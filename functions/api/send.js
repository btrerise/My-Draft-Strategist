// --- SEND TO ANOTHER DEVICE (CLOUDFLARE PAGES FUNCTION) ---
// The mailbox behind "Send to another device" (improvements S69; the browser's half is js/shared/send/). It holds one
// locked copy per code for up to an hour. It never sees the code or anything readable: the browser makes a lookup name
// and a key from the code, locks the data with the key, and sends only the name and the locked bytes.
//
//   PUT    /api/send   x-send-id: <name>, body: the locked bytes  -> 204
//   POST   /api/send   x-send-id: <name>                          -> 200 with the bytes, or 404
//   DELETE /api/send   x-send-id: <name>                          -> 204 (the other device has saved it: works once)
//
// One exact path for all three, with the name in a header: the free plan's rate-limit rule can match only a path, and
// the name stays out of request logs. Reading is a POST so that nothing between here and the browser caches it.
//
// Stored in the KV namespace the ADP lists use (FFC_LISTS), under its own prefix, with KV's own expiry. A full day's
// writes (1,000 on the free plan) stop new codes and leave the ADP lists on their last saved copy.

export const MAX_BYTES = 1024 * 1024;
export const KEEP_SECONDS = 60 * 60;
const KEY_PREFIX = 'send:';

const answer = (status, error) => new Response(error ? JSON.stringify({ error }) : null, {
    status,
    headers: { 'cache-control': 'no-store', ...(error ? { 'content-type': 'application/json; charset=utf-8' } : {}) },
});

export async function onRequest({ request, env }) {
    const { method } = request;
    if (!['PUT', 'POST', 'DELETE'].includes(method)) return answer(405, 'Use PUT, POST or DELETE.');
    const id = request.headers.get('x-send-id') || '';
    if (!/^[0-9a-f]{64}$/.test(id)) return answer(400, 'x-send-id must be 64 hex digits.');
    const store = env && env.FFC_LISTS;
    if (!store) return answer(503, 'Storage is not set up.');
    const key = KEY_PREFIX + id;

    try {
        if (method === 'DELETE') {
            await store.delete(key);
            return answer(204);
        }
        if (method === 'POST') {
            const bytes = await store.get(key, 'arrayBuffer');
            if (!bytes) return answer(404, 'Nothing under that name.');
            return new Response(bytes, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } });
        }
        if (Number(request.headers.get('content-length')) > MAX_BYTES) return answer(413, 'Too big.');
        const bytes = await request.arrayBuffer();
        if (bytes.byteLength > MAX_BYTES) return answer(413, 'Too big.');
        if (!bytes.byteLength) return answer(400, 'Nothing to keep.');
        await store.put(key, bytes, { expirationTtl: KEEP_SECONDS });
        return answer(204);
    } catch (err) {
        return answer(503, `Storage failed (${err && err.message}).`);
    }
}
