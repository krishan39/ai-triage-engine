const { Queue, Worker } = require('bullmq');
const { redisConnection } = require('../config/db');
const { generateEmbedding } = require('../config/gemini');
const { chunkText } = require('../utils/chunker');
const DocumentChunk = require('../models/DocumentChunk');
const { recordUsage } = require('../services/auditService');

const docQueue = new Queue('document-ingestion', { connection: redisConnection });

const docWorker = new Worker(
  'document-ingestion',
  async (job) => {
    const { tenantId, title = 'Support Policy', text } = job.data;
    const start = Date.now();

    // 1. Split document into overlapping chunks
    const chunks = chunkText(text, 500, 100);
    console.log(`[Job ${job.id}] Split "${title}" into ${chunks.length} chunk(s) for ${tenantId}`);

    let estimatedTokens = 0;

    // 2. Embed each chunk and persist in MongoDB
    for (let i = 0; i < chunks.length; i++) {
      const chunkContent = chunks[i];
      const vector = await generateEmbedding(chunkContent);

      await DocumentChunk.create({
        tenantId,
        sourceTitle: title,
        chunkIndex: i,
        text: chunkContent,
        embedding: vector,
      });

      // Rough token estimate for embedding billing (~4 chars per token)
      estimatedTokens += Math.ceil(chunkContent.length / 4);
    }

    const latencyMs = Date.now() - start;

    // 3. Log ingestion token usage to MySQL
    await recordUsage({
      tenantId,
      endpoint: '/api/v1/documents (worker)',
      model: 'gemini-embedding-001',
      promptTokens: estimatedTokens,
      completionTokens: 0,
      latencyMs,
      status: 'success',
    });

    console.log(`[Job ${job.id}] Saved ${chunks.length} vector(s) to MongoDB in ${latencyMs}ms`);
    return { chunksSaved: chunks.length };
  },
  { connection: redisConnection }
);

docWorker.on('failed', (job, err) => {
  console.error(`[Job ${job.id}] Failed:`, err.message);
});

module.exports = { docQueue };
