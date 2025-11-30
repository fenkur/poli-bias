const db = require('../config/database');

class Analysis {
  // Find analysis by URL
  static async findByUrl(url) {
    const query = `
      SELECT * FROM analyses 
      WHERE url = $1 AND expires_at > NOW()
      LIMIT 1
    `;
    
    try {
      const result = await db.query(query, [url]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error finding analysis by URL:', error);
      throw error;
    }
  }

  // Find analysis by content hash
  static async findByContentHash(contentHash) {
    const query = `
      SELECT * FROM analyses 
      WHERE content_hash = $1 AND expires_at > NOW()
      ORDER BY analyzed_at DESC
      LIMIT 1
    `;
    
    try {
      const result = await db.query(query, [contentHash]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error finding analysis by content hash:', error);
      throw error;
    }
  }

  // Create new analysis
  static async create(data) {
    const query = `
      INSERT INTO analyses (
        url, canonical_url, content_hash, title, author, 
        publish_date, source, bias_score, bias_explanation,
        emotional_framing, fact_opinion, summary, related_sources,
        expires_at, word_count
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      ON CONFLICT (url) 
      DO UPDATE SET
        content_hash = EXCLUDED.content_hash,
        bias_score = EXCLUDED.bias_score,
        bias_explanation = EXCLUDED.bias_explanation,
        emotional_framing = EXCLUDED.emotional_framing,
        fact_opinion = EXCLUDED.fact_opinion,
        summary = EXCLUDED.summary,
        related_sources = EXCLUDED.related_sources,
        analyzed_at = CURRENT_TIMESTAMP,
        expires_at = EXCLUDED.expires_at
      RETURNING *
    `;

    const ttlDays = parseInt(process.env.CACHE_TTL_DAYS) || 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + ttlDays);

    const values = [
      data.url,
      data.canonicalUrl || data.url,
      data.contentHash,
      data.title,
      data.author,
      data.publishDate,
      data.source,
      data.biasScore,
      data.biasExplanation,
      JSON.stringify(data.emotionalFraming),
      JSON.stringify(data.factOpinion),
      data.summary,
      JSON.stringify(data.relatedSources),
      expiresAt,
      data.wordCount
    ];

    try {
      const result = await db.query(query, values);
      return result.rows[0];
    } catch (error) {
      console.error('Error creating analysis:', error);
      throw error;
    }
  }

  // Delete expired analyses (cleanup job)
  static async deleteExpired() {
    const query = `
      DELETE FROM analyses 
      WHERE expires_at < NOW()
      RETURNING id
    `;
    
    try {
      const result = await db.query(query);
      return result.rows.length;
    } catch (error) {
      console.error('Error deleting expired analyses:', error);
      throw error;
    }
  }

  // Get statistics
  static async getStats() {
    const query = `
      SELECT 
        COUNT(*) as total_analyses,
        COUNT(*) FILTER (WHERE expires_at > NOW()) as active_analyses,
        AVG(bias_score) as avg_bias_score,
        COUNT(*) FILTER (WHERE analyzed_at > NOW() - INTERVAL '24 hours') as analyses_last_24h
      FROM analyses
    `;
    
    try {
      const result = await db.query(query);
      return result.rows[0];
    } catch (error) {
      console.error('Error getting stats:', error);
      throw error;
    }
  }
}

module.exports = Analysis;