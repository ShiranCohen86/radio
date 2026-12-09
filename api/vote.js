// POST /api/vote {device, id} → this device says the shared "ad" is really music
import { ObjectId } from 'mongodb';
import { db, cors, readBody, allow, ipKey, isDevice } from './_lib.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    const b = readBody(req), device = String(b.device || ''), id = String(b.id || '');
    if (!isDevice(device) || !ObjectId.isValid(id)) return res.status(400).json({ error: 'bad request' });
    const d = await db();
    if (!(await allow(d, 'vote:' + device, 60)) || !(await allow(d, ipKey(req), 150))) return res.status(429).json({ error: 'limit' });
    await d.collection('ads').updateOne({ _id: new ObjectId(id) }, { $addToSet: { against: device }, $pull: { devices: device } });
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'server' });
  }
}
