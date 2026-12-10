require('dotenv').config();
const express = require('express');
const { connectMongo, mysqlPool } = require('./config/db');
const { docQueue } = require('./queues/docQueue');
const { generateTriageResponse } = require('./config/gemini');

const app = express();
app.use(express.json());

// Health check across all 3 data stores
app.get('/health', async (req, res) => {
  const [rows] = await mysqlPool.query('SELECT 1 AS ok');
  res.json({ status: 'healthy', mysql: rows[0].ok === 1 });
});

// Async document ingestion endpoint
app.post('/api/v1/documents', async (req, res) => {
  const { tenantId = 'tenant_demo', text } = req.body;
  if (!text) return res.status(400).json({ error: 'text is required' });

  const job = await docQueue.add('embed-doc', { tenantId, text }, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
  });

  res.status(202).json({ message: 'Queued for embedding', jobId: job.id });
});

// Quick test endpoint for Gemini generation
app.post('/api/v1/test-chat', async (req, res) => {
  const { prompt, context = [] } = req.body;
  const result = await generateTriageResponse(prompt, context);
  res.json(result);
});

const PORT = process.env.PORT || 3000;
connectMongo().then(() => {
  app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
});
