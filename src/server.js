require('dotenv').config();
const express = require('express');
const { connectMongo, mysqlPool } = require('./config/db');
const { docQueue } = require('./queues/docQueue');
const { generateTriageResponse } = require('./config/gemini');

const { authAndQuotaCheck } = require('./middleware/authQuota');
const { recordUsage } = require('./services/auditService');

const app = express();
app.use(express.json());

// Health check across all 3 data stores
app.get('/health', async (req, res) => {
  const [rows] = await mysqlPool.query('SELECT 1 AS ok');
  res.json({ status: 'healthy', mysql: rows[0].ok === 1 });
});


app.post('/api/v1/documents', authAndQuotaCheck, async (req, res) => {
  const { title = 'Support Policy', text } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });

  const job = await docQueue.add(
    'embed-doc',
    { tenantId: req.tenant.tenant_id, title, text },
    { attempts: 3, backoff: { type: 'exponential', delay: 2000 } }
  );

  res.status(202).json({
    message: 'Document queued for chunking and embedding',
    tenantId: req.tenant.tenant_id,
    jobId: job.id,
  });
});


app.post('/api/v1/test-chat', authAndQuotaCheck, async (req, res) => {
  const { prompt, context = [] } = req.body;
  if (!prompt) return res.status(400).json({ error: 'prompt is required' });

  const start = Date.now();
  try {
    const result = await generateTriageResponse(prompt, context);
    const latencyMs = Date.now() - start;

    await recordUsage({
      tenantId: req.tenant.tenant_id,
      endpoint: '/api/v1/test-chat',
      model: 'gemini-3.5-flash-lite',
      promptTokens: result.usage?.promptTokenCount || 0,
      completionTokens: result.usage?.candidatesTokenCount || 0,
      latencyMs,
      status: 'success',
    });

    res.json({ ...result, latencyMs });
  } catch (err) {
    const latencyMs = Date.now() - start;
    await recordUsage({
      tenantId: req.tenant.tenant_id,
      endpoint: '/api/v1/test-chat',
      model: 'gemini-3.5-flash-lite',
      latencyMs,
      status: 'failed',
    });
    res.status(502).json({ error: 'LLM generation failed', details: err.message });
  }
});


const PORT = process.env.PORT || 3000;
connectMongo().then(() => {
  app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
});
