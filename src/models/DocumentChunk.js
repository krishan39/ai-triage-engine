const mongoose = require('mongoose');

const documentChunkSchema = new mongoose.Schema(
  {
    tenantId: {
      type: String,
      required: true,
      index: true, // Essential for multi-tenant isolation
    },
    sourceTitle: {
      type: String,
      default: 'Untitled Document',
    },
    chunkIndex: {
      type: Number,
      required: true,
    },
    text: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number], // 768-dimension float array from gemini-embedding-001
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DocumentChunk', documentChunkSchema);
