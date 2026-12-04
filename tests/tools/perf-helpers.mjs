// Shared by the opt-in timing tools (tab-switch.tool.mjs, improvements S17; league-switch.tool.mjs, F22).
import { execFileSync } from 'node:child_process';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('../..', import.meta.url));
const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
};

// Serves local files from REF (when set) instead of serve.mjs. A context route, so it also answers the service worker's
// own requests (its precache, then every reload): a page route didn't, and the pages measured the working tree (F22).
export async function routeRef(page, REF) {
    if (!REF) return;
    await page.context().route((url) => url.hostname === 'localhost', (route) => {
        let rel = new URL(route.request().url()).pathname.replace(/^\/+/, '');
        if (rel === '' || rel.endsWith('/')) rel += 'index.html';
        try {
            const body = execFileSync('git', ['show', `${REF}:${rel}`], { cwd: REPO, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
            return route.fulfill({ status: 200, body, contentType: TYPES[extname(rel)] || 'application/octet-stream' });
        } catch {
            return route.fulfill({ status: 404, body: 'Not found' });
        }
    });
}

// Adds a CPU profile's self time per function (name and file:line) into `into` (ms).
export function addSelfTimes(into, profile) {
    const byId = new Map(profile.nodes.map(n => [n.id, n]));
    const dt = new Map();
    profile.samples.forEach((id, i) => dt.set(id, (dt.get(id) || 0) + (profile.timeDeltas[i] || 0) / 1000));
    for (const [id, ms] of dt) {
        const f = byId.get(id).callFrame;
        const where = f.url ? `${f.url.replace(/^.*?\/\/[^/]+/, '')}:${f.lineNumber + 1}` : '';
        const key = `${f.functionName || '(anonymous)'} ${where}`.trim();
        into.set(key, (into.get(key) || 0) + ms);
    }
}

export const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };

// Every Lineup Strategist value keyed by the league's id gets n - 1 more copies (leagues named "<name> 2" and on).
// Returns the copies' ids. Reload the page afterwards.
export async function cloneLeagues(page, id, n) {
    const ids = Array.from({ length: n - 1 }, (_, i) => `${id.slice(0, -3)}${String(100 + i)}`);
    await page.evaluate(({ id, ids }) => {
        for (const key of Object.keys(localStorage).filter(k => k.startsWith('mls_'))) {
            let v; try { v = JSON.parse(localStorage.getItem(key)); } catch { continue; }
            if (key === 'mls_leagues' && Array.isArray(v)) {
                const base = v.find(l => l.leagueId === id);
                v.push(...ids.map((cid, i) => ({ ...structuredClone(base), leagueId: cid, name: `${base.name} ${i + 2}` })));
            } else if (v && typeof v === 'object' && !Array.isArray(v) && id in v) {
                for (const cid of ids) v[cid] = structuredClone(v[id]);
            } else if (Array.isArray(v) && v.some(x => x && Array.isArray(x.leagueIds) && x.leagueIds.includes(id))) {
                for (const set of v) if (set?.leagueIds?.includes(id)) set.leagueIds.push(...ids);
            } else continue;
            localStorage.setItem(key, JSON.stringify(v));
        }
    }, { id, ids });
    return ids;
}
