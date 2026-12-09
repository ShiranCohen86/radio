// GET  /api/ads  → ads confirmed by at least MIN_DEVICES devices (and not voted down)
// POST /api/ads  {device, fp, st, name} → add a marked ad, or count this device on the same ad
import { db, cors, readBody, allow, ipKey, isDevice, b64ToU32, sameAd } from './_lib.js';

const MIN = Number(process.env.MIN_DEVICES) || 2;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const d = await db(), col = d.collection('ads');
    if (req.method === 'GET') {
      const docs = await col.find({}, { projection: { fp: 1, devices: 1, against: 1 } }).sort({ t: -1 }).limit(1500).toArray();
      const ads = docs.filter(x => x.devices.length >= MIN && (x.against || []).length < x.devices.length)
        .slice(0, 300).map(x => ({ id: String(x._id), fp: x.fp, n: x.devices.length }));
      res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
      return res.status(200).json({ ads, min: MIN });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
    const b = readBody(req), device = String(b.device || ''), fpB64 = String(b.fp || '');
    if (!isDevice(device)) return res.status(400).json({ error: 'device' });
    const fp = b64ToU32(fpB64);
    if (fp.length < 370 || fp.length > 1120) return res.status(400).json({ error: 'fp' });
    if (!(await allow(d, 'dev:' + device, 40)) || !(await allow(d, ipKey(req), 150))) return res.status(429).json({ error: 'limit' });

    const recent = await col.find({}, { projection: { fp: 1, devices: 1 } }).sort({ t: -1 }).limit(600).toArray();
    for (const x of recent) {
      if (!sameAd(fp, b64ToU32(x.fp))) continue;
      await col.updateOne({ _id: x._id }, { $addToSet: { devices: device }, $pull: { against: device }, $set: { seen: new Date() } });
      const n = x.devices.includes(device) ? x.devices.length : x.devices.length + 1;
      return res.status(200).json({ id: String(x._id), matched: true, n, shared: n >= MIN });
    }
    const r = await col.insertOne({ fp: fpB64, devices: [device], against: [], st: String(b.st || '').slice(0, 120),
      name: String(b.name || '').slice(0, 120), t: new Date() });
    return res.status(201).json({ id: String(r.insertedId), matched: false, n: 1, shared: MIN <= 1 });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'server' });
  }
}
