// server-wrapper.js
import http from 'node:http';

const originalCreateServer = http.createServer;
http.createServer = function (opts, requestListener) {
  const listener = typeof opts === 'function' ? opts : requestListener;
  const options = typeof opts === 'object' ? opts : {};

  const wrappedListener = (req, res) => {
    const method = (req.method || '').toUpperCase();
    if (method === 'TRACE' || method === 'TRACK') {
      res.writeHead(405, {
        'Content-Type': 'text/plain',
        'Allow': 'GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD',
      });
      res.end('Method Not Allowed');
      return;
    }
    return listener(req, res);
  };

  if (typeof opts === 'function') {
    return originalCreateServer.call(http, wrappedListener);
  }
  return originalCreateServer.call(http, options, wrappedListener);
};

// Delegate to Next.js standalone server
await import('./server.js');

