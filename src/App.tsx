import { ChangeEventHandler, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import OGImage from './OGImage';
import { primaryColor, secondaryColor } from './colors';
import { extractFlightFields } from './flightFields';
import './styles.css';

interface FlightInfo {
  airline: string;
  number: string;
  date: string;
}

function cleanFlightInfo(input: FlightInfo): FlightInfo {
  return {
    airline: (input.airline || '').trim().toUpperCase(),
    number: (input.number || '').trim().replace(/\D/g, ''),
    date: (input.date || '').trim()
  };
}

export function useFlightInfo() {
  const [searchParams, setSearchParams] = useSearchParams();

  const info: FlightInfo = useMemo(
    () =>
      cleanFlightInfo({
        airline: searchParams.get('airline') || '',
        number: searchParams.get('number') || '',
        date: searchParams.get('date') || ''
      }),
    [searchParams]
  );
  const isValid = useMemo<boolean>(() => info.airline.length > 0 && info.date.length > 0 && info.number.length > 0, [info]);

  const setInfo = (info: Partial<FlightInfo>) => {
    setSearchParams(
      (prevParams) => {
        Object.entries(info).forEach((v) => {
          prevParams.set(v[0], v[1]);
        });
        return prevParams;
      },
      { replace: true }
    );
  };

  return { info, setInfo, isValid };
}

export default function App() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flightData, setFlightData] = useState<any>(null);
  const [copied, setCopied] = useState(false);
  const { info, setInfo, isValid } = useFlightInfo();
  const [formInfo, setFormInfo] = useState<FlightInfo>({ airline: '', number: '', date: '' });
  const shareUrl = flightData ? window.location.href : null;
  const submitDisabled = useMemo(() => loading || formInfo.airline.trim() == '' || formInfo.date.trim() == '' || formInfo.number.trim() == '', [formInfo, loading]);

  async function fetchFlight(al: string, num: string, dt: string) {
    setLoading(true);
    setError(null);
    setFlightData(null);
    setCopied(false);
    try {
      const res = await fetch(`/api/flight/${al.toUpperCase()}/${num}?departureDate=${dt}`);
      if (!res.ok) throw new Error(`API returned ${res.status}`);
      setFlightData(await res.json());
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setFormInfo(info);
  }, []);

  useEffect(() => {
    fetchFlight(info.airline, info.number, info.date);
  }, [info]);

  const handleChange: ChangeEventHandler<HTMLInputElement, HTMLInputElement> = (e) => {
    const value = e.currentTarget.value;
    const name = e.currentTarget.name as keyof FlightInfo;
    setFormInfo((v) => cleanFlightInfo({ ...v, [name]: value }));
  };

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setInfo(formInfo);
  };

  const doShare = () => {
    if (navigator.share) {
      navigator
        .share({
          // title: 'Title',
          // text: 'Description',
          url: window.location.href
        })
        .then(() => console.log('Successful share'))
        .catch((error) => console.log('Error sharing', error));
    }
  };

  async function copyLink() {
    if (!shareUrl) return;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const el = document.createElement('textarea');
        el.value = shareUrl;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div
      style={{
        fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
        minHeight: '100vh',
        background: '#f0f4f8',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      {/* Title */}
      <div style={{ background: secondaryColor, width: '100%', color: '#fff' }}>
        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'between' }}>
          <div style={{ fontSize: '2rem', padding: 10 }}>✈️</div>
          <h1 style={{ fontSize: '1.7rem', padding: 10, fontWeight: 600, color: '#f1f1f1', margin: 0 }}>
            Flight<span style={{ color: primaryColor }}>&#8594;</span>Share
          </h1>
          <div style={{ flexGrow: 1 }} />
          <p style={{ padding: 10, color: '#c6c6c6', fontSize: '.95rem' }}>Look up a flight and share it instantly via text, email, etc.</p>
        </div>
      </div>

      {/* Form */}
      <div style={{ width: '100%', background: '#fff' }}>
        <form
          onSubmit={handleSubmit}
          style={{
            background: '#fff',
            boxShadow: '0 8px 40px rgba(0,0,0,.1)',
            padding: '1rem'
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '1rem'
            }}
          >
            <div>
              <label>Airline Code</label>
              <input type='text' size={8} name='airline' value={formInfo.airline} onChange={handleChange} maxLength={3} placeholder='' required />
            </div>
            <div>
              <label>Flight #</label>
              <input type='text' size={8} name='number' value={formInfo.number} onChange={handleChange} placeholder='' required />
            </div>
            <div>
              <label>Departure Date</label>
              <input style={{ paddingRight: '.65rem', textIndent: '.3rem' }} type='date' name='date' value={formInfo.date} onChange={handleChange} required />
            </div>
            <div>
              <label>&nbsp;</label>
              <button type='submit' disabled={submitDisabled} className='btn-primary'>
                {loading ? 'Looking up…' : 'Find Flight'}
              </button>
            </div>
          </div>
          {error && isValid && <div style={{ marginTop: '1rem', color: '#ef4444', fontSize: '.875rem', textAlign: 'center' }}>{error}</div>}
        </form>
      </div>
      {/* Flight card */}
      <div style={{ height: '2rem' }} />
      {flightData && flightData?.flight ? (
        <div style={{ width: 550, maxWidth: 'calc(100vw - 2rem)' }}>
          <div style={{ width: '100%' }}>
            <OGImage {...extractFlightFields(flightData, info.airline)} airline={info.airline} flightNumber={info.number} date={info.date} style={{ width: '100%', height: 'auto', borderRadius: 16 }} />
          </div>

          <div style={{ height: '1rem' }} />
          <button className='btn-primary' style={{ width: '100%', height: 'auto' }} onClick={doShare}>
            <h1 style={{ margin: 0 }}>Share</h1>
          </button>
          {/* Share link */}
          <div style={{ height: '2rem' }} />
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              boxShadow: '0 4px 20px rgba(0,0,0,.08)',
              padding: '1.25rem 1.5rem'
            }}
          >
            <div style={{ fontSize: '.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: '.6rem' }}>Share this flight</div>
            <div style={{ display: 'flex', gap: '.75rem', alignItems: 'center' }}>
              <input readOnly type='text' value={shareUrl ?? ''} style={{ flex: 1, fontSize: '.85rem', color: '#475569' }} />
              <button onClick={copyLink} className='btn-primary' style={{ background: copied ? '#22c55e' : '#3b82f6' }}>
                {copied ? '✓ Copied' : 'Copy'}
              </button>
            </div>
            <p style={{ marginTop: '.6rem', fontSize: '.75rem', color: '#94a3b8' }}>Anyone who opens this link will see a full flight card — including in iMessage previews.</p>
          </div>
          <div style={{ height: '2rem' }} />

          <div style={{ margin: '0 auto', width: '100%', height: 150, border: '1px solid black', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Ad Spot</div>

          <div style={{ height: 200 }} />
        </div>
      ) : loading ? (
        <h2>Loading...</h2>
      ) : isValid ? (
        <h2>Flight not found</h2>
      ) : null}
      <div style={{ position: 'fixed', left: 0, bottom: 0, right: 0, backgroundColor: '#ff6600', color: '#fff', textAlign: 'center' }}>
        <h3>
          This domain is for sale! Contact{' '}
          <a style={{ color: '#0e135d' }} href='mailto:nfernandez@servex-us.com'>
            nfernandez@servex-us.com
          </a>
        </h3>
      </div>
    </div>
  );
}
