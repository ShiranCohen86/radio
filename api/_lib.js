// Shared helpers for the API functions. Files starting with "_" are not exposed as endpoints by Vercel.
import { MongoClient } from 'mongodb';
import crypto from 'node:crypto';

let clientP = null;
export async function db() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  if (!clientP) {
    clientP = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 5 }).connect().catch(e => { clientP = null; throw e; });
    clientP.then(c => c.db(dbName()).collection('ads').createIndex({ t: -1 })).catch(() => {});
  }
  return (await clientP).db(dbName());
}
const dbName = () => process.env.MONGODB_DB || 'rakmuzika';

export function cors(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  return false;
}

export function readBody(req) {
  const b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  try { return JSON.parse(Buffer.isBuffer(b) ? b.toString('utf8') : String(b || '{}')); } catch { return {}; }
}

/* fixed-window rate limit: at most `max` calls per key per day */
export async function allow(d, key, max) {
  const day = new Date().toISOString().slice(0, 10);
  const r = await d.collection('limits').findOneAndUpdate(
    { _id: `${key}:${day}` }, { $inc: { n: 1 }, $setOnInsert: { t: new Date() } }, { upsert: true, returnDocument: 'after' });
  const n = r && (r.n ?? (r.value && r.value.n));
  return (n || 1) <= max;
}
export const ipKey = req => 'ip:' + crypto.createHash('sha256')
  .update(String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() + (process.env.SALT || 'rak-muzika')).digest('hex').slice(0, 16);

export const isDevice = s => /^[0-9a-f-]{36}$/i.test(s);

/* ---- fingerprints: same format and matching as the app ---- */
export function b64ToU32(s) {
  try { const b = Buffer.from(s, 'base64'); const n = b.length >> 2; const u = new Uint32Array(n); for (let i = 0; i < n; i++) u[i] = b.readUInt32LE(i * 4); return u; }
  catch { return new Uint32Array(0); }
}
function pop32(x) { x = x - ((x >>> 1) & 0x55555555); x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0F0F0F0F, 0x01010101) >>> 24; }
export function fpMatch(q, ad) {
  const Q = q.length, L = ad.length; if (L < Q) return 1; let best = 1;
  for (let o = 0; o <= L - Q; o++) {
    let e = 0, n = 0; for (let i = 0; i < Q; i += 4) { e += pop32(q[i] ^ ad[o + i]); n += 32; }
    if (e / n < .36) { let f = 0; for (let i = 0; i < Q; i++) f += pop32(q[i] ^ ad[o + i]); const b = f / (Q * 32); if (b < best) best = b; }
  }
  return best;
}
/* two recordings are the same ad when a slice of either is found inside the other */
export function sameAd(a, b) {
  const Q = 186;
  for (const [x, y] of [[a, b], [b, a]]) for (const f of [.2, .5, .8]) {
    if (x.length < Q) continue; const s = Math.floor((x.length - Q) * f);
    if (fpMatch(x.subarray(s, s + Q), y) < .3) return true;
  }
  return false;
}
