import slugify from '@sindresorhus/slugify';
import * as cheerio from 'cheerio';
import express from 'express';
import fs from 'fs';
import path from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { extractFlightFields } from './flightFields';
import OGImage from './OGImage';

const app = express();
const PORT = 3001;
const FLIGHTVIEW_HOME = 'https://www.flightview.com';
const FLIGHTVIEW_BASE = 'https://app-api.flightview.com/api/v2';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9'
};

// ── Session cookie cache ──────────────────────────────────────────────────────
let cachedCookie: string | null = null;
let cookieExpiry = 0;

async function getSessionCookie(): Promise<string> {
  if (cachedCookie && Date.now() < cookieExpiry) return cachedCookie;

  const res = await fetch(FLIGHTVIEW_HOME, {
    headers: { ...BROWSER_HEADERS, Accept: 'text/html' }
  });

  // Use cheerio to confirm the page loaded and log the title
  const $ = cheerio.load(await res.text());
  console.log(`[session] flightview.com loaded — "${$('title').text().trim()}"`);

  // Extract acaAffinity from Set-Cookie header
  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/acaAffinity="([^"]+)"/);
  if (!match) throw new Error('acaAffinity cookie not found in flightview.com response');

  cachedCookie = `acaAffinity="${match[1]}"`;
  cookieExpiry = Date.now() + 10 * 60 * 1000; // cache for 10 minutes
  console.log(`[session] cookie cached: ${cachedCookie}`);
  return cachedCookie;
}

async function fetchFlightJSON(airline: string, number: string, departureDate: string) {
  const cookie = await getSessionCookie();
  const url = `${FLIGHTVIEW_BASE}/flight/${airline}/${number}?departureDate=${departureDate}`;

  const res = await fetch(url, {
    headers: {
      ...BROWSER_HEADERS,
      Accept: 'application/json',
      Cookie: cookie,
      Referer: `${FLIGHTVIEW_HOME}/`,
      Origin: FLIGHTVIEW_HOME
    }
  });

  if (!res.ok) {
    // Cookie may have expired — clear cache and surface the error
    cachedCookie = null;
    throw new Error(`FlightView API returned ${res.status}`);
  }
  return res.json();
}

app.use((_req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  next();
});

// Proxy flight data to FlightView API
app.get('/api/flight/:airline/:number', async (req, res) => {
  const { airline, number } = req.params;
  const { departureDate } = req.query as { departureDate: string };

  try {
    const data = await fetchFlightJSON(airline.toUpperCase(), number, departureDate);
    res.json(data);
  } catch (err: any) {
    console.error('[api]', err.message);
    res.status(502).json({ error: err.message });
  }
});

const emptyOGImage = path.resolve(__dirname, '../static/noflightinfo.png');

const purgeInterval = 1000 * 60 * 60;
const maxAge = 1000 * 60 * 60 * 24;
let lastPurge = 0;

// function to purge images in the images/ folder that are older than 1 week
function purgeImages() {
  if (Date.now() - lastPurge < purgeInterval) {
    return;
  }
  lastPurge = Date.now();
  const imagesDir = path.resolve(__dirname, '../images');
  const files = fs.readdirSync(imagesDir);
  const now = Date.now();
  files.forEach((file) => {
    const filepath = path.join(imagesDir, file);
    const stats = fs.statSync(filepath);
    const mtime = stats.mtime.getTime();
    if (now - mtime > maxAge) {
      fs.unlink(filepath, (err) => {
        if (err) console.error('Failed to delete old image:', err);
      });
    }
  });
}

// run purgeImages() every 10 minutes
setInterval(purgeImages, purgeInterval);

const failedFlightData = new Set();

app.get('/share/:airline/:number/:date/og-image.png', async (req, res) => {
  const { airline, number, date } = req.params;

  const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  const isValidNumber = /^\d+$/.test(number);
  const isValidAirline = /[A-Z]{2}/.test(airline);

  if (!isValidDate || !isValidNumber || !isValidAirline) {
    res.sendFile(emptyOGImage);
    return;
  }

  const filename = slugify([airline, number, date].join('_')) + '.png';

  if (failedFlightData.has(filename)) {
    return res.sendFile(emptyOGImage);
  }

  const filepath = path.resolve(__dirname, '../images', filename);

  if (fs.existsSync(filepath)) {
    return res.sendFile(filepath);
  }

  try {
    const flight = await fetchFlightJSON(airline.toUpperCase(), number, date);

    if (!flight?.flight) {
      failedFlightData.add(filename);
      return res.sendFile(emptyOGImage);
    }

    const svg = buildOGImage(airline.toUpperCase(), number, date, flight);
    const png = await sharp(Buffer.from(svg)).png().toBuffer();

    fs.writeFile(filepath, png, (err) => {
      if (err) console.error('Failed to save image cache:', err);
    });

    res.type('image/png').send(png);
  } catch {
    res.sendFile(emptyOGImage);
  }
});

// Dynamic OG image (PNG) for iMessage rich previews — SVG is not supported by iMessage
// app.get('/share/:airline/:number/:date/og-image.png', async (req, res) => {
//   const { airline, number, date } = req.params;
//   let flight: Record<string, any> | null = null;
//   try {
//     flight = await fetchFlightJSON(airline.toUpperCase(), number, date);
//   } catch {
//     /* fallback */
//   }
//   const svg = buildOGImage(airline.toUpperCase(), number, date, flight);
//   const png = await sharp(Buffer.from(svg)).png().toBuffer();
//   res.type('image/png').send(png);
// });

// Server-rendered share page with Open Graph tags for iMessage / SMS previews
// app.get('/share/:airline/:number/:date', async (req, res) => {
//   const { airline, number, date } = req.params;
//   let flight: Record<string, any> | null = null;
//   try {
//     flight = await fetchFlightJSON(airline.toUpperCase(), number, date);
//   } catch {
//     /* render a fallback card if the fetch fails */
//   }

//   const proto = req.headers['x-forwarded-proto'] ?? 'http';
//   const host = req.headers.host ?? 'localhost:3001';
//   const imageUrl = `${proto}://${host}/share/${airline.toUpperCase()}/${number}/${date}/og-image.png`;

//   res.type('html').send(buildShareHTML(airline.toUpperCase(), number, date, flight, imageUrl));
// });

// Root route: inject OG meta tags into index.html when flight params are present.
// Vite proxies /?airline=&number=&date= here; all other root requests go to Vite directly.
app.get('/', async (req, res) => {
  const { airline, number, date } = req.query as Record<string, string>;
  if (!airline || !number || !date) {
    return res.status(400).send('Missing flight params');
  }

  let flight: Record<string, any> | null = null;
  try {
    flight = await fetchFlightJSON(airline.toUpperCase(), number, date);
  } catch {
    /* fallback */
  }

  const proto = req.headers['x-forwarded-proto'] ?? 'http';
  const host = req.headers.host ?? 'localhost:3001';
  const imageUrl = `${proto}://${host}/share/${airline.toUpperCase()}/${number}/${date}/og-image.png`;

  const { fromCode, toCode, fromCity, toCity, depTime, arrTime, status, aircraft, duration, depTerminal, depGate, arrTerminal, arrGate } = extractFlightFields(flight, airline.toUpperCase());

  const title = `✈️ ${airline.toUpperCase()} ${number}  ${fromCode} → ${toCode}`;
  const descParts = [`${fromCity} → ${toCity}`, `Departs ${depTime}`, arrTime !== '—' ? `Arrives ${arrTime}` : '', duration, aircraft, depTerminal ? `${fromCode} ${depTerminal}${depGate ? ` ${depGate}` : ''}` : '', arrTerminal ? `${toCode} ${arrTerminal}${arrGate ? ` ${arrGate}` : ''}` : '', status]
    .filter(Boolean)
    .join(' · ');

  const metaTags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${descParts}"/>`,
    `<meta property="og:title" content="${title}"/>`,
    `<meta property="og:description" content="${descParts}"/>`,
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:image" content="${imageUrl}"/>`,
    `<meta property="og:image:type" content="image/png"/>`,
    `<meta property="og:image:width" content="1200"/>`,
    `<meta property="og:image:height" content="630"/>`,
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${title}"/>`,
    `<meta name="twitter:description" content="${descParts}"/>`,
    `<meta name="twitter:image" content="${imageUrl}"/>`
  ].join('\n');

  // Resolve index.html — project root in dev, dist/ in production
  const distHtml = path.resolve('./dist/index.html');
  const devHtml = path.resolve('./index.html');
  const isDev = !fs.existsSync(distHtml) && fs.existsSync(devHtml);
  const indexPath = isDev ? devHtml : fs.existsSync(distHtml) ? distHtml : null;
  if (!indexPath) return res.status(500).send('index.html not found');

  // In dev mode Express bypasses Vite's transformIndexHtml, so Vite never gets to
  // inject (a) its HMR client and (b) the @vitejs/plugin-react preamble script.
  // Without those two scripts the browser throws "can't detect preamble".
  // Inject them ourselves whenever we're serving the raw dev index.html.
  const vitePreamble = isDev
    ? `<script type="module" src="/@vite/client"></script>\n` +
      `<script type="module">\n` +
      `  import RefreshRuntime from "/@react-refresh";\n` +
      `  RefreshRuntime.injectIntoGlobalHook(window);\n` +
      `  window.$RefreshReg$ = () => {};\n` +
      `  window.$RefreshSig$ = () => (type) => type;\n` +
      `  window.__vite_plugin_react_preamble_installed__ = true;\n` +
      `</script>`
    : '';

  const html = fs.readFileSync(indexPath, 'utf-8');
  // Replace bare <title> (if any) and inject OG tags + vite preamble before </head>
  const injected = html.replace(/<title>[^<]*<\/title>/, '').replace('</head>', `${vitePreamble}\n${metaTags}\n</head>`);

  res.type('html').send(injected);
});

// function buildShareHTML(airline: string, number: string, date: string, data: any, imageUrl: string): string {
//   const { fromCode, toCode, fromCity, toCity, depTime, arrTime, status, airlineName, aircraft, duration, depTerminal, arrTerminal, depGate, arrGate, statusColor } = extractFlightFields(data, airline);

//   const title = `✈️ ${airline} ${number}  ${fromCode} → ${toCode}`;

//   const descParts = [
//     `${fromCity} → ${toCity}`,
//     `Departs ${depTime}`,
//     arrTime !== '—' ? `Arrives ${arrTime}` : '',
//     duration ? duration : '',
//     aircraft ? aircraft : '',
//     depTerminal ? `${fromCode} ${depTerminal}${depGate ? ` ${depGate}` : ''}` : '',
//     arrTerminal ? `${toCode} ${arrTerminal}${arrGate ? ` ${arrGate}` : ''}` : '',
//     status
//   ]
//     .filter(Boolean)
//     .join(' · ');

//   const depDetail = [depTerminal, depGate].filter(Boolean).join(' · ');
//   const arrDetail = [arrTerminal, arrGate].filter(Boolean).join(' · ');
//   const sc = statusColor;

//   return `<!DOCTYPE html>
// <html lang="en"><head>
// <meta charset="UTF-8"/>
// <meta name="viewport" content="width=device-width,initial-scale=1"/>
// <title>${title}</title>
// <meta name="description" content="${descParts}"/>
// <meta property="og:title" content="${title}"/>
// <meta property="og:description" content="${descParts}"/>
// <meta property="og:type" content="website"/>
// <meta property="og:image" content="${imageUrl}"/>
// <meta property="og:image:type" content="image/png"/>
// <meta property="og:image:width" content="1200"/>
// <meta property="og:image:height" content="630"/>
// <meta name="twitter:card" content="summary_large_image"/>
// <meta name="twitter:title" content="${title}"/>
// <meta name="twitter:description" content="${descParts}"/>
// <meta name="twitter:image" content="${imageUrl}"/>
// <style>
// *{box-sizing:border-box;margin:0;padding:0}
// body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#f0f4f8;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1rem}
// .card{background:#fff;border-radius:20px;box-shadow:0 8px 40px rgba(0,0,0,.12);padding:2rem;max-width:480px;width:100%}
// .header{display:flex;align-items:center;justify-content:space-between;margin-bottom:1.25rem}
// .airline{font-size:.8rem;color:#64748b;font-weight:600;text-transform:uppercase;letter-spacing:.05em}
// .flight-num{font-size:1.4rem;font-weight:700;color:#1e293b}
// .badge{font-size:.72rem;font-weight:700;color:#fff;background:${sc};padding:.3rem .75rem;border-radius:99px;text-transform:uppercase;letter-spacing:.04em}
// .date{font-size:.78rem;color:#94a3b8;margin-bottom:1.25rem}
// .route{display:flex;align-items:center;gap:1rem;margin-bottom:1.5rem}
// .airport{flex:1}
// .airport-code{font-size:2.2rem;font-weight:800;color:#1e293b;line-height:1}
// .airport-city{font-size:.78rem;color:#64748b;margin-top:.2rem}
// .airport-detail{font-size:.72rem;color:#94a3b8;margin-top:.15rem}
// .arrow{font-size:1.4rem;color:#94a3b8;flex-shrink:0}
// .times{display:grid;grid-template-columns:1fr 1fr;gap:1rem;border-top:1px solid #f1f5f9;padding-top:1.25rem}
// .time-block label{font-size:.68rem;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:600}
// .time-block .time{font-size:1.5rem;font-weight:700;color:#1e293b;margin-top:.2rem}
// .meta{margin-top:1rem;padding-top:1rem;border-top:1px solid #f1f5f9;display:flex;gap:1.5rem;flex-wrap:wrap}
// .meta-item{font-size:.75rem;color:#64748b}
// .meta-item span{display:block;font-size:.65rem;color:#94a3b8;text-transform:uppercase;letter-spacing:.05em;margin-bottom:.15rem}
// </style></head>
// <body><div class="card">
//   <div class="header">
//     <div><div class="airline">${airlineName}</div><div class="flight-num">${airline} ${number}</div></div>
//     <span class="badge">${status}</span>
//   </div>
//   <div class="date">📅 ${date}</div>
//   <div class="route">
//     <div class="airport">
//       <div class="airport-code">${fromCode}</div>
//       <div class="airport-city">${fromCity}</div>
//       ${depDetail ? `<div class="airport-detail">${depDetail}</div>` : ''}
//     </div>
//     <div class="arrow">→</div>
//     <div class="airport" style="text-align:right">
//       <div class="airport-code">${toCode}</div>
//       <div class="airport-city">${toCity}</div>
//       ${arrDetail ? `<div class="airport-detail">${arrDetail}</div>` : ''}
//     </div>
//   </div>
//   <div class="times">
//     <div class="time-block"><label>Departs</label><div class="time">${depTime}</div></div>
//     <div class="time-block" style="text-align:right"><label>Arrives</label><div class="time">${arrTime}</div></div>
//   </div>
//   ${
//     aircraft || duration
//       ? `
//   <div class="meta">
//     ${aircraft ? `<div class="meta-item"><span>Aircraft</span>${aircraft}</div>` : ''}
//     ${duration ? `<div class="meta-item"><span>Duration</span>${duration}</div>` : ''}
//   </div>`
//       : ''
//   }
// </div></body></html>`;
// }

function buildOGImage(airline: string, number: string, date: string, data: any): string {
  const fields = extractFlightFields(data, airline);
  return renderToStaticMarkup(React.createElement(OGImage, { airline, flightNumber: number, date, ...fields }));
}

// OG image preview — view at native 1200×630 in the browser, refresh to iterate
app.get('/share/:airline/:number/:date/og-preview', async (req, res) => {
  const { airline, number, date } = req.params;
  let flight: Record<string, any> | null = null;
  try {
    flight = await fetchFlightJSON(airline.toUpperCase(), number, date);
  } catch {
    /* fallback */
  }
  const svg = buildOGImage(airline.toUpperCase(), number, date, flight);
  res.setHeader('Cache-Control', 'no-store');
  res.type('html').send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>OG Preview · ${airline.toUpperCase()} ${number} · ${date}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #000; display: flex; flex-direction: column; align-items: center;
           justify-content: center; min-height: 100vh; gap: 16px; }
    svg { max-width: 100%; border-radius: 16px; box-shadow: 0 8px 48px #0008; }
    p { color: #555; font: 13px/1 system-ui, sans-serif; }
  </style>
</head>
<body>
  ${svg}
  <p>1200 × 630 · Refresh to update</p>
</body>
</html>`);
});

app.listen(PORT, () => console.log(`API server running on http://localhost:${PORT}`));
