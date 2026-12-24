// A Cloudflare KV namespace in memory, for functions/api/send.js: here and in tests/send-device.spec.mjs.
export function memoryKv() {
    const data = new Map();
    return {
        data,
        options: [],
        async get(key) { return data.get(key) ?? null; },
        async put(key, value, options) { this.options.push(options); data.set(key, value); },
        async delete(key) { data.delete(key); },
    };
}
