const { GoogleGenAI, Type } = require('@google/genai');

const ai = new GoogleGenAI({});

async function generateEmbedding(text) {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: {
      taskType: 'RETRIEVAL_DOCUMENT',
      outputDimensionality: 768,
    },
  });
  return response.embeddings[0].values;
}

async function generateQueryEmbedding(query) {
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: query,
    config: {
      taskType: 'RETRIEVAL_QUERY',
      outputDimensionality: 768,
    },
  });
  return response.embeddings[0].values;
}

async function generateTriageResponse(prompt, retrievedDocs = []) {
  const contextBlock = retrievedDocs
    .map((d, idx) => `[Source ${idx + 1}: ${d.sourceTitle} | Score: ${d.score.toFixed(3)}]\n${d.text}`)
    .join('\n\n---\n\n');

  const systemInstruction = `You are an enterprise support triage engine.
Answer strictly using the provided context sources. If the context does not contain the answer, set "answer" to "Insufficient documentation to answer this request." and "confidence" to "low".`;

  const fullPrompt = `Retrieved Context:\n${contextBlock || 'No documents found.'}\n\nCustomer Ticket / Query:\n${prompt}`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: fullPrompt,
    config: {
      systemInstruction,
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: { type: Type.STRING },
          urgency: { type: Type.STRING, enum: ['low', 'medium', 'high', 'critical'] },
          sentiment: { type: Type.STRING, enum: ['positive', 'neutral', 'frustrated', 'angry'] },
          category: { type: Type.STRING },
          confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
        },
        required: ['answer', 'urgency', 'sentiment', 'category', 'confidence'],
      },
    },
  });

  return {
    triage: JSON.parse(response.text),
    usage: response.usageMetadata,
  };
}

module.exports = {
  generateEmbedding,
  generateQueryEmbedding,
  generateTriageResponse,
};
