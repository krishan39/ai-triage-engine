const DocumentChunk = require('../models/DocumentChunk');
const { generateQueryEmbedding } = require('../config/gemini');

function cosineSimilarity(vecA, vecB) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function searchTenantDocuments({ tenantId, query, topK = 3, minScore = 0.45 }) {
  const queryVector = await generateQueryEmbedding(query);

  // If using MongoDB Atlas Cloud / Atlas Local with a vector index named 'vector_index':
  if (process.env.USE_ATLAS_VECTOR_SEARCH === 'true') {
    const results = await DocumentChunk.aggregate([
      {
        $vectorSearch: {
          index: 'vector_index',
          path: 'embedding',
          queryVector,
          numCandidates: 50,
          limit: topK,
          filter: { tenantId: { $eq: tenantId } }, // Pre-filter for multi-tenant security
        },
      },
      {
        $project: {
          _id: 1,
          sourceTitle: 1,
          chunkIndex: 1,
          text: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ]);
    return results.filter((r) => r.score >= minScore);
  }

  // Local MongoDB fallback: tenant-isolated cosine similarity search
  const tenantChunks = await DocumentChunk.find({ tenantId })
    .select('sourceTitle chunkIndex text embedding')
    .lean();

  const scored = tenantChunks
    .map((doc) => ({
      _id: doc._id,
      sourceTitle: doc.sourceTitle,
      chunkIndex: doc.chunkIndex,
      text: doc.text,
      score: cosineSimilarity(queryVector, doc.embedding),
    }))
    .filter((doc) => doc.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored;
}

module.exports = { searchTenantDocuments };
