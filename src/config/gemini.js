const { GoogleGenAI } = require('@google/genai');

// Automatically picks up process.env.GEMINI_API_KEY
const ai = new GoogleGenAI({});

async function generateEmbedding(text) {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: {
      taskType: 'RETRIEVAL_DOCUMENT',
      outputDimensionality: 768, // Clean dimension size for MongoDB Vector Search
    },
  });
  return response.embeddings[0].values;
}

async function generateTriageResponse(prompt, contextChunks = []) {
  const systemInstruction = `You are an enterprise support triage assistant. 
Answer strictly using the provided context. If the answer is not in the context, say "Insufficient documentation."`;

  const fullPrompt = `Context:\n${contextChunks.join('\n---\n')}\n\nUser Query: ${prompt}`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: fullPrompt,
    config: {
      systemInstruction,
      temperature: 0.2,
    },
  });

  return {
    text: response.text,
    usage: response.usageMetadata, // Contains promptTokenCount & candidatesTokenCount
  };
}

module.exports = { generateEmbedding, generateTriageResponse };
