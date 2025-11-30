const express = require('express');
const router = express.Router();

const Analysis = require('../models/Analysis');
const GroqAIService = require('../services/groq.service');
const NewsAPIService = require('../services/newsapi.service');
const DuckDuckGoService = require('../services/duckduckgo.service');
const { generateQuickHash } = require('../utils/contentHash');
const { normalizeUrl, extractCanonicalUrl } = require('../utils/urlNormalizer');

// POST /api/analyze - Main analysis endpoint
router.post('/analyze', async (req, res) => {
  try {
    const { url, title, content, author, publishDate, source, wordCount } = req.body;

    // Validation
    if (!url || !content) {
      return res.status(400).json({
        error: 'Missing required fields: url and content'
      });
    }

    if (wordCount && wordCount < 100) {
      return res.status(400).json({
        error: 'Article content too short for meaningful analysis'
      });
    }

    // Normalize URL for consistent caching
    const canonicalUrl = extractCanonicalUrl(url);
    const normalizedUrl = normalizeUrl(url);

    // Generate content hash
    const contentHash = generateQuickHash(title || '', content);

    console.log(`📊 Analysis request for: ${title}`);

    // Step 1: Check cache by URL
    let cachedAnalysis = await Analysis.findByUrl(normalizedUrl);
    
    // Step 2: If not found, check by content hash (handles same article, different URL)
    if (!cachedAnalysis) {
      cachedAnalysis = await Analysis.findByContentHash(contentHash);
      
      if (cachedAnalysis) {
        console.log(`✅ Cache hit by content hash`);
      }
    } else {
      console.log(`✅ Cache hit by URL`);
    }

    // If cached and not expired, return cached result
    if (cachedAnalysis) {
      return res.json({
        cached: true,
        biasScore: cachedAnalysis.bias_score,
        biasExplanation: cachedAnalysis.bias_explanation,
        emotionalFraming: cachedAnalysis.emotional_framing,
        factOpinion: cachedAnalysis.fact_opinion,
        summary: cachedAnalysis.summary,
        relatedSources: cachedAnalysis.related_sources || []
      });
    }

    console.log(`🔄 Performing fresh analysis...`);

    // Step 3: Perform fresh analysis with Groq
    const aiAnalysis = await GroqAIService.analyzeArticle({
      title: title || 'Untitled',
      content,
      author: author || 'Unknown',
      publishDate: publishDate || 'Unknown',
      source: source || 'Unknown'
    });

    // Step 4: Find related articles (parallel requests)
    const [newsApiResults, duckDuckGoResults] = await Promise.allSettled([
      NewsAPIService.searchRelatedArticles(title, [], url),
      DuckDuckGoService.findSimilarArticles(title, url)
    ]);

    // Combine results from both sources
    let relatedSources = [];
    if (newsApiResults.status === 'fulfilled') {
      relatedSources = [...newsApiResults.value];
    }
    if (duckDuckGoResults.status === 'fulfilled' && relatedSources.length < 3) {
      // Add DDG results if we don't have enough from NewsAPI
      relatedSources = [...relatedSources, ...duckDuckGoResults.value]
        .slice(0, 5); // Limit to 5 total
    }

    // Step 5: Save to database
    const savedAnalysis = await Analysis.create({
      url: normalizedUrl,
      canonicalUrl,
      contentHash,
      title: title || 'Untitled',
      author: author || 'Unknown',
      publishDate: publishDate || 'Unknown',
      source: source || 'Unknown',
      wordCount: wordCount || content.split(/\s+/).length,
      biasScore: aiAnalysis.biasScore,
      biasExplanation: aiAnalysis.biasExplanation,
      emotionalFraming: aiAnalysis.emotionalFraming,
      factOpinion: aiAnalysis.factOpinion,
      summary: aiAnalysis.summary,
      relatedSources
    });

    console.log(`✅ Analysis complete and cached`);

    // Return analysis
    res.json({
      cached: false,
      biasScore: savedAnalysis.bias_score,
      biasExplanation: savedAnalysis.bias_explanation,
      emotionalFraming: savedAnalysis.emotional_framing,
      factOpinion: savedAnalysis.fact_opinion,
      summary: savedAnalysis.summary,
      relatedSources: savedAnalysis.related_sources
    });

  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({
      error: 'Failed to analyze article',
      message: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// GET /api/analyze/:url - Get cached analysis by URL
router.get('/analyze/:url', async (req, res) => {
  try {
    const url = decodeURIComponent(req.params.url);
    const normalizedUrl = normalizeUrl(url);
    
    const analysis = await Analysis.findByUrl(normalizedUrl);
    
    if (!analysis) {
      return res.status(404).json({
        error: 'No cached analysis found for this URL'
      });
    }

    res.json({
      cached: true,
      biasScore: analysis.bias_score,
      biasExplanation: analysis.bias_explanation,
      emotionalFraming: analysis.emotional_framing,
      factOpinion: analysis.fact_opinion,
      summary: analysis.summary,
      relatedSources: analysis.related_sources,
      analyzedAt: analysis.analyzed_at
    });

  } catch (error) {
    console.error('Get analysis error:', error);
    res.status(500).json({
      error: 'Failed to retrieve analysis'
    });
  }
});

// GET /api/stats - Get database statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await Analysis.getStats();
    res.json(stats);
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({
      error: 'Failed to retrieve statistics'
    });
  }
});

// DELETE /api/cleanup - Clean up expired analyses (admin endpoint)
router.delete('/cleanup', async (req, res) => {
  try {
    // In production, protect this endpoint with authentication
    const deletedCount = await Analysis.deleteExpired();
    
    res.json({
      message: 'Cleanup complete',
      deletedCount
    });
  } catch (error) {
    console.error('Cleanup error:', error);
    res.status(500).json({
      error: 'Failed to clean up expired analyses'
    });
  }
});

module.exports = router;