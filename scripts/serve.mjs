// Local preview of the client-side game. Serve only regular game assets.
import { createServer } from 'node:http';
import { lstat, readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const root = new URL('../game/', import.meta.url);
const host = '127.0.0.1';
const port = Number(process.env.PORT || 43173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json'],
  ['.png', 'image/png'],
  ['.woff', 'font/woff'],
]);

const server = createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  const path = req.url.split('?')[0];
  const name = path === '/' ? 'index.html' : path.slice(1);
  const type = types.get(extname(name));
  if (!type || !/^\/[a-zA-Z0-9_.-]*$/.test(path) || name.startsWith('.')) {
    return res.writeHead(404).end();
  }
  try {
    const file = new URL(name, root);
    if (!(await lstat(file)).isFile()) return res.writeHead(404).end();
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (err) {
    res.writeHead(err.code === 'ENOENT' ? 404 : 500).end();
  }
});
server.on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? 'Port in use. Try PORT=' + (port + 1) + ' npm start' : err.message);
  process.exitCode = 1;
});
server.listen(port, host, () => console.log('Hubberts Bridge  http://' + host + ':' + port + '/'));
