// Minimal static file server for the repo root, used by playwright.config.mjs.
// No dependencies, no caching, real 404s -- a missing file must fail a test, not fall back
// to index.html the way some dev servers do.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT || 4173);
const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webp': 'image/webp',
    '.woff2': 'font/woff2',
};

// The site's own _headers (improvements W9, W12), so every spec runs under the content rules: a page that breaks one logs it in
// the console, which preparePage (helpers.mjs) collects as an error. CSP=enforce blocks for real while the policy is on trial.
const HEADERS = Object.fromEntries((await readFile(join(ROOT, '_headers'), 'utf8').catch(() => '')).split('\n')
    .map((l) => l.match(/^\s+([A-Za-z-]+): (\S.*)$/)).filter(Boolean)
    .map(([, name, value]) => [process.env.CSP === 'enforce' ? name.replace(/-Report-Only$/, '') : name, value]));

const server = createServer(async (req, res) => {
    try {
        let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        // Like Cloudflare Pages: a folder's index.html is only served at the folder.
        if (path.endsWith('/index.html')) {
            res.writeHead(308, { ...HEADERS, Location: path.slice(0, -'index.html'.length) + new URL(req.url, 'http://x').search }).end();
            return;
        }
        let file = normalize(join(ROOT, path));
        if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
        if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
        if (/\/worker\.js$/.test(path)) await new Promise(r => setTimeout(r, 2500)); const body = await readFile(file);
        res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(body);
    } catch {
        // Like Cloudflare Pages since the site has a 404.html (improvements A1 follow-up): that page, status 404.
        const page = await readFile(join(ROOT, '404.html')).catch(() => 'Not found');
        res.writeHead(404, { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(page);
    }
});
// Node closes a connection that has been idle for 5 s; a request sent at that very moment failed with ECONNRESET.
server.keepAliveTimeout = 0;
server.listen(PORT, () => console.log(`serving ${ROOT} on http://localhost:${PORT}`));
