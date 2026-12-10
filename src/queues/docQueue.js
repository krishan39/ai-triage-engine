const { Queue, Worker } = require('bullmq');
const { redisConnection } = require('../config/db');
const { generateEmbedding } = require('../config/gemini');

const docQueue = new Queue('document-ingestion', { connection: redisConnection });

const docWorker = new Worker(
  'document-ingestion',
  async (job) => {
    const { tenantId, text } = job.data;
    console.log(`[Job ${job.id}] Generating embedding for tenant: ${tenantId}...`);

    const vector = await generateEmbedding(text);
    console.log(`[Job ${job.id}] Generated ${vector.length}-dim vector successfully.`);

    // Day 4 Task: Save { tenantId, text, embedding: vector } to MongoDB here
    return { dimensions: vector.length };
  },
  { connection: redisConnection }
);

docWorker.on('failed', (job, err) => {
  console.error(`[Job ${job.id}] Failed:`, err.message);
});

module.exports = { docQueue };
