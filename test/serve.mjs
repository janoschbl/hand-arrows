// Serves this repository for the tests and for local work on the page. node test/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.md': 'text/plain' };

export async function serve(port = 0) {
  const server = createServer(async (req, res) => {
    try {
      let path = join(ROOT, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''));
      if ((await stat(path)).isDirectory()) {
        if (!req.url.split('?')[0].endsWith('/')) { res.writeHead(302, { location: req.url.split('?')[0] + '/' }); return res.end(); }
        path = join(path, 'index.html');
      }
      const body = await readFile(path);
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise(done => server.listen(port, '127.0.0.1', done));
  server.unref();
  return `http://localhost:${server.address().port}/`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { console.log(await serve(+process.argv[2] || 4400)); setInterval(() => {}, 1e6); }
