const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');

const app = next({ dev: false });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url, true);
    handle(req, res, parsedUrl);
  });

  server.listen(3000, '0.0.0.0', () => {
    console.log('> Ready on http://0.0.0.0:3000');
  });

  // Keep process alive
  setInterval(() => {
    const used = process.memoryUsage();
    console.log(`[heartbeat] rss=${Math.round(used.rss/1024/1024)}MB uptime=${process.uptime()}s`);
  }, 30000);
});
