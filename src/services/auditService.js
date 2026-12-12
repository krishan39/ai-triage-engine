const { mysqlPool } = require('../config/db');

async function recordUsage({
  tenantId,
  endpoint,
  model,
  promptTokens = 0,
  completionTokens = 0,
  latencyMs = 0,
  status = 'success',
}) {
  const totalTokens = promptTokens + completionTokens;
  const currentMonth = new Date().toISOString().slice(0, 7);
  const conn = await mysqlPool.getConnection();

  try {
    await conn.beginTransaction();

    // 1. Insert immutable audit log
    await conn.query(
      `INSERT INTO audit_logs 
       (tenant_id, endpoint, model, prompt_tokens, completion_tokens, total_tokens, latency_ms, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [tenantId, endpoint, model, promptTokens, completionTokens, totalTokens, latencyMs, status]
    );

    // 2. Atomically upsert monthly token quota usage
    if (totalTokens > 0) {
      await conn.query(
        `INSERT INTO usage_quotas (tenant_id, billing_month, tokens_used)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE tokens_used = tokens_used + VALUES(tokens_used)`,
        [tenantId, currentMonth, totalTokens]
      );
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    console.error('Failed to record MySQL audit/usage:', err.message);
  } finally {
    conn.release();
  }
}

module.exports = { recordUsage };
