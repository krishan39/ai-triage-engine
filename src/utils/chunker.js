/**
 * Splits long text into overlapping chunks while respecting word boundaries.
 */
function chunkText(text, chunkSize = 500, overlap = 100) {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  if (cleanText.length <= chunkSize) {
    return [cleanText];
  }

  const chunks = [];
  let start = 0;

  while (start < cleanText.length) {
    let end = start + chunkSize;

    // Avoid cutting a word in half if we aren't at the end of the text
    if (end < cleanText.length) {
      const lastSpace = cleanText.lastIndexOf(' ', end);
      if (lastSpace > start) {
        end = lastSpace;
      }
    }

    chunks.push(cleanText.slice(start, end).trim());
    start = end - overlap;
    if (start < 0) start = 0;
    if (end >= cleanText.length) break;
  }

  return chunks;
}

module.exports = { chunkText };
