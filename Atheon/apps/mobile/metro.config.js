const http = require('node:http');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;

config.server.enhanceMiddleware = (middleware, server) => {
  const fallback = enhance ? enhance(middleware, server) : middleware;
  return (req, res, next) => {
    if (!/^\/api\/v1(?:\/|\?|$)/.test(req.url)) return fallback(req, res, next);

    const headers = {};
    for (const key of ['authorization', 'content-type', 'accept']) {
      if (req.headers[key]) headers[key] = req.headers[key];
    }
    const upstream = http.request({
      hostname: '127.0.0.1', port: 3000, path: req.url, method: req.method, headers,
    }, (reply) => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.on('error', () => res.destroy());
      reply.pipe(res);
    });
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy();
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Cannot reach the local API on port 3000.' }));
    });
    res.on('close', () => upstream.destroy());
    req.pipe(upstream);
  };
};

module.exports = config;
