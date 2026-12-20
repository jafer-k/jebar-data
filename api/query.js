// api/query.js
import { createClient } from '@libsql/client';
const db = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });

function checkSelect(sql) {
  if (typeof sql !== 'string' || !sql.trim()) return 'sql required';
  const t = sql.trim();
  if (t.split(';').filter(s => s.trim()).length > 1) return 'one statement only';
  const verb = (t.match(/^\s*([A-Za-z]+)\b/) || [])[1]?.toUpperCase();
  if (verb !== 'SELECT' && verb !== 'WITH') return 'only SELECT/WITH allowed';
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (req.headers['x-api-key'] !== process.env.API_KEY) return res.status(401).json({ error: 'unauthorized' });

  const sql = req.body?.sql;
  const err = checkSelect(sql);
  if (err) return res.status(400).json({ error: err });

  try {
    const result = await db.execute({ sql, args: [] });
    return res.status(200).json({
      ok: true,
      columns: result.columns,
      rows: result.rows,
      rowCount: result.rows.length
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
