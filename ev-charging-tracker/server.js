// Simple zero-dependency static file server for local development
// Usage: node server.js
// Serves the current directory at http://localhost:8080

const http = require('http');
const fs = require('fs');
const path = require('path');

const port = process.env.PORT || 8080;
const root = __dirname;

const mimeTypes = {
  '.html': 'text/html; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=UTF-8',
  '.csv': 'text/csv; charset=UTF-8',
};

function send(res, status, content, headers = {}) {
  res.writeHead(status, {
    'Cache-Control': 'no-cache',
    ...headers,
  });
  res.end(content);
}

function serveFile(filePath, res) {
  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      send(res, 404, 'Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = mimeTypes[ext] || 'application/octet-stream';
    const stream = fs.createReadStream(filePath);
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
    });
    stream.pipe(res);
    stream.on('error', () => send(res, 500, 'Server Error'));
  });
}

const server = http.createServer((req, res) => {
  try {
    let reqPath = decodeURIComponent(req.url.split('?')[0]);
    if (reqPath === '/') reqPath = '/index.html';

    // Ensure sw.js is served from the root path
    const safePath = path.normalize(reqPath).replace(/^\/+/, '/');
    const filePath = path.join(root, safePath);

    // Prevent directory traversal
    if (!filePath.startsWith(root)) {
      send(res, 403, 'Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (!err && stats.isDirectory()) {
        // Try to serve index.html inside directory
        const indexPath = path.join(filePath, 'index.html');
        fs.access(indexPath, fs.constants.R_OK, (idxErr) => {
          if (idxErr) {
            send(res, 404, 'Not Found');
          } else {
            serveFile(indexPath, res);
          }
        });
        return;
      }

      // Fallback for client-side routes (not required here but harmless)
      if (err || !stats.isFile()) {
        const fallback = path.join(root, 'index.html');
        fs.access(fallback, fs.constants.R_OK, (fbErr) => {
          if (fbErr) send(res, 404, 'Not Found');
          else serveFile(fallback, res);
        });
        return;
      }

      serveFile(filePath, res);
    });
  } catch (e) {
    send(res, 500, 'Server Error');
  }
});

server.listen(port, () => {
  console.log(`EV Charging Tracker running at http://localhost:${port}`);
});
