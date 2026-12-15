import { Redis } from "@upstash/redis";

const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").trim();
const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "").trim();

function createMemoryRedis() {
  if (!globalThis.__memKV) globalThis.__memKV = new Map();
  const store = globalThis.__memKV;
  const nowSec = () => Math.floor(Date.now() / 1000);
  const clean = (k) => {
    const entry = store.get(k);
    if (!entry) return null;
    if (entry.exp && entry.exp <= nowSec()) {
      store.delete(k);
      return null;
    }
    return entry;
  };
  return {
    __isMemory: true,
    async get(k) {
      const e = clean(k);
      return e ? e.val : null;
    },
    async set(k, val, opts) {
      const exp = opts && opts.ex ? nowSec() + Number(opts.ex) : null;
      store.set(k, { val, exp });
      return "OK";
    },
    async del(...keys) {
      let c = 0;
      for (const k of keys) if (store.delete(k)) c++;
      return c;
    },
    async incr(k) {
      const e = clean(k);
      const next = (Number(e?.val) || 0) + 1;
      store.set(k, { val: next, exp: e?.exp || null });
      return next;
    },
    async expire(k, sec) {
      const e = clean(k);
      if (!e) return 0;
      e.exp = nowSec() + Number(sec);
      return 1;
    },
    async scan(cursor, opts = {}) {
      const pattern = String(opts.match || "*");
      const regex = new RegExp(
        "^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"
      );
      const matched = [];
      for (const k of Array.from(store.keys())) {
        if (clean(k) && regex.test(k)) matched.push(k);
      }
      return ["0", matched];
    },
    async mget(...keys) {
      return keys.map((k) => {
        const e = clean(k);
        return e ? e.val : null;
      });
    },
  };
}

export const redis = url && token ? new Redis({ url, token }) : createMemoryRedis();
export const isRedisConfigured = Boolean(url && token);
