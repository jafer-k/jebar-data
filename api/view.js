// api/view.js
import { createClient } from '@libsql/client';

const db = createClient({
  url:       process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const FIELDS = [
  'orgUnit_name', 'orgUnit_type', 'orgUnit_ownership',
  'woreda_name', 'zone_name', 'region_name', 'country_name',
  'period_name', 'dataElement_name', 'dataset_name',
];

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
    const result = await db.execute(`
      SELECT
        v.value        AS value,
        o.uid          AS orgUnit,
        o.name         AS orgUnit_name,
        t.name         AS orgUnit_type,
        ow.name        AS orgUnit_ownership,
        w.name         AS woreda_name,
        z.name         AS zone_name,
        r.name         AS region_name,
        c.name         AS country_name,
        p.periodId     AS period_code,
        p.name         AS period_name,
        d.uid          AS dataElement,
        d.name         AS dataElement_name,
        ds.name        AS dataset_name
      FROM tblValue v
      JOIN tblOrg o           ON o.id = v.orgId
      LEFT JOIN tblType t     ON t.typeId = o.typeId
      LEFT JOIN tblOwnership ow ON ow.ownershipId = o.ownershipId
      LEFT JOIN tblWoreda w   ON w.id = o.woredaId
      LEFT JOIN tblZone z     ON z.id = w.zoneId
      LEFT JOIN tblRegion r   ON r.id = z.regionId
      LEFT JOIN tblCountry c  ON c.id = r.countryId
      JOIN tblPeriod p        ON p.id = v.periodId
      JOIN tblDataelement d   ON d.id = v.dataelementId
      LEFT JOIN tblDataset ds ON ds.id = d.datasetId
    `);

    const rows = result.rows || [];

    const uniques = {};
    for (const f of FIELDS) {
      const s = new Set();
      for (const r of rows) {
        const v = r[f];
        if (v != null && v !== '') s.add(String(v));
      }
      uniques[f] = [...s].sort();
    }

    return res.status(200).json({
      ok: true,
      count: rows.length,
      rows,
      uniques,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
