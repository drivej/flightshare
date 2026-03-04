const http = require('http');
const fs = require('fs');
const path = require('path');

const STATIC_IP = '<your_static_local_IP>'; // e.g., '192.168.0.100'
const PORT = 80; // Use a port above 1024 to avoid needing admin privileges

const server = http.createServer((req, res) => {
  // Logic to determine file path from request URL
  let filePath = path.join(__dirname, 'public', req.url === '/' ? 'index.html' : req.url);

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('File not found');
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' }); // Set correct Content-Type as needed
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, STATIC_IP, () => {
  console.log(`Server running at http://${STATIC_IP}:${PORT}/`);
});
