const crypto = require('crypto');
const { mysqlPool } = require('../config/db');

async function authAndQuotaCheck(req, res, next) {
  try {
    const rawKey = req.headers['x-api-key'];
    if (!rawKey) {
      return res.status(401).json({ error: 'Missing x-api-key header' });
    }

    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const currentMonth = new Date().toISOString().slice(0, 7); // 'YYYY-MM'

    const [rows] = await mysqlPool.query(
      `SELECT 
         t.id AS tenant_id,
         t.name,
         t.status,
         t.monthly_token_limit,
         COALESCE(q.tokens_used, 0) AS tokens_used
       FROM api_keys k
       JOIN tenants t ON k.tenant_id = t.id
       LEFT JOIN usage_quotas q 
         ON t.id = q.tenant_id AND q.billing_month = ?
       WHERE k.key_hash = ? AND k.is_active = TRUE
       LIMIT 1`,
      [currentMonth, keyHash]
    );

    if (rows.length === 0) {
      return res.status(403).json({ error: 'Invalid or inactive API key' });
    }

    const tenant = rows[0];

    if (tenant.status !== 'active') {
      return res.status(403).json({ error: 'Tenant account is suspended' });
    }

    if (Number(tenant.tokens_used) >= Number(tenant.monthly_token_limit)) {
      return res.status(429).json({
        error: 'Monthly token quota exceeded',
        limit: tenant.monthly_token_limit,
        used: tenant.tokens_used,
      });
    }

    req.tenant = tenant;
    next();
  } catch (err) {
    console.error('Auth/Quota middleware error:', err);
    res.status(500).json({ error: 'Internal authentication error' });
  }
}

module.exports = { authAndQuotaCheck };
