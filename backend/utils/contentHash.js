const crypto = require('crypto');

/**
 * Generate SHA-256 hash of article content
 * Used to detect duplicate articles even if URLs differ
 */
function generateContentHash(content) {
  // Normalize content: lowercase, remove extra whitespace, remove punctuation
  const normalized = content
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Generate SHA-256 hash
  return crypto
    .createHash('sha256')
    .update(normalized)
    .digest('hex');
}

/**
 * Generate hash from title + first 1000 chars of content
 * Faster for comparison while still unique
 */
function generateQuickHash(title, content) {
  const combined = `${title}${content.substring(0, 1000)}`;
  const normalized = combined
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return crypto
    .createHash('sha256')
    .update(normalized)
    .digest('hex');
}

module.exports = {
  generateContentHash,
  generateQuickHash
};