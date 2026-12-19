// api/lookup.js
import { createClient } from '@libsql/client';

const db = createClient({
  url:       process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  if (req.headers['x-api-key'] !== process.env.API_KEY) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const [orgs, periods, des] = await Promise.all([
      db.execute(`
        SELECT o.id, o.uid, o.name, o.typeId, t.name AS typeName
        FROM tblOrg o
        LEFT JOIN tblType t ON t.typeId = o.typeId
      `),
      db.execute(`SELECT id, periodId, name FROM tblPeriod`),
      db.execute(`SELECT id, uid, name FROM tblDataelement`),
    ]);

    const org = {};
    for (const r of orgs.rows) {
      org[r.uid] = {
        id:       Number(r.id),
        name:     r.name,
        typeId:   r.typeId == null ? null : Number(r.typeId),
        typeName: r.typeName || null,
      };
    }

    const period = {};
    for (const r of periods.rows) {
      period[r.periodId] = { id: Number(r.id), name: r.name };
    }

    const dataelement = {};
    for (const r of des.rows) {
      dataelement[r.uid] = { id: Number(r.id), name: r.name };
    }

    return res.status(200).json({ org, period, dataelement });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
