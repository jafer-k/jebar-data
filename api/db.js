// api/db-batch.js
import { createClient } from '@libsql/client';
const db = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });

const ALLOWED_VERBS = ['SELECT','INSERT','UPDATE','DELETE','ALTER','CREATE','DROP'];

function validateOne(sql) {
  if (typeof sql !== 'string' || !sql.trim()) return 'sql required';
  const t = sql.trim();
  if (t.split(';').filter(s => s.trim()).length > 1) return 'one statement only';
  const verb = (t.match(/^\s*([A-Za-z]+)\b/) || [])[1]?.toUpperCase();
  if (!verb || !ALLOWED_VERBS.includes(verb)) return 'verb not allowed';
  return null;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (req.headers['x-api-key'] !== process.env.API_KEY) return res.status(401).json({ error: 'unauthorized' });

  const stmts = req.body?.statements;
  if (!Array.isArray(stmts) || !stmts.length)
    return res.status(400).json({ error: 'statements array required' });

  for (let i = 0; i < stmts.length; i++) {
    const err = validateOne(stmts[i]);
    if (err) return res.status(400).json({ error: `statement ${i}: ${err}` });
  }

  try {
    /* db.batch() runs the array inside a single transaction */
    const results = await db.batch(stmts.map(sql => ({ sql, args: [] })), 'write');
    const changes = results.reduce((a, r) => a + (r.rowsAffected ?? 0), 0);
    return res.status(200).json({ ok: true, statements: stmts.length, changes });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
