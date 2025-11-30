const axios = require('axios');
const Groq = require('groq-sdk');

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

class NewsAPIService {
  constructor() {
    this.apiKey = process.env.NEWS_API_KEY;
    this.baseUrl = 'https://newsapi.org/v2';
  }

  // Search for related articles based on keywords
  async searchRelatedArticles(title, keywords, excludeUrl) {
    if (!this.apiKey) {
      console.warn('NewsAPI key not configured');
      return [];
    }

    try {
      // Extract main keywords from title
      const searchQuery = this.extractSearchTerms(title, keywords);
      
      const response = await axios.get(`${this.baseUrl}/everything`, {
        params: {
          q: searchQuery,
          language: 'en',
          sortBy: 'relevancy',
          pageSize: 5,
          apiKey: this.apiKey
        },
        timeout: 5000
      });

      if (response.data.status === 'ok' && response.data.articles) {
        // Filter out the current article and format results
        return response.data.articles
          .filter(article => article.url !== excludeUrl)
          .slice(0, 4)
          .map(article => ({
            title: article.title,
            url: article.url,
            source: article.source.name,
            publishedAt: article.publishedAt,
            description: article.description
          }));
      }

      return [];
    } catch (error) {
      if (error.response?.status === 429) {
        console.warn('NewsAPI rate limit exceeded');
      } else {
        console.error('NewsAPI search error:', error.message);
      }
      return [];
    }
  }

  // Get top headlines for a category
  async getTopHeadlines(category = 'general', country = 'us') {
    if (!this.apiKey) {
      return [];
    }

    try {
      const response = await axios.get(`${this.baseUrl}/top-headlines`, {
        params: {
          category,
          country,
          pageSize: 10,
          apiKey: this.apiKey
        },
        timeout: 5000
      });

      if (response.data.status === 'ok' && response.data.articles) {
        return response.data.articles.map(article => ({
          title: article.title,
          url: article.url,
          source: article.source.name,
          publishedAt: article.publishedAt
        }));
      }

      return [];
    } catch (error) {
      console.error('NewsAPI headlines error:', error.message);
      return [];
    }
  }

  // Extract meaningful search terms from title and content using Groq
  async extractSearchTerms(title, keywords) {
    // If we have custom keywords, use them
    if (keywords && keywords.length > 0) {
      return keywords.slice(0, 5).join(' ');
    }

    // Use Groq to intelligently extract key search terms
    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: 'Extract the 3-5 most important keywords from this article title for searching related news. Return only the keywords separated by spaces, no explanation.'
          },
          {
            role: 'user',
            content: title
          }
        ],
        temperature: 0.2,
        max_tokens: 50
      });

      const extractedTerms = response.choices[0].message.content.trim();
      return extractedTerms;
    } catch (error) {
      console.error('Groq keyword extraction error:', error.message);
      // Fallback to simple extraction
      return this.fallbackExtractSearchTerms(title);
    }
  }

  // Fallback: Simple keyword extraction without AI
  fallbackExtractSearchTerms(title) {
    // Remove common stop words
    const stopWords = [
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been',
      'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
      'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that',
      'these', 'those', 'what', 'which', 'who', 'when', 'where', 'why', 'how'
    ];

    // Clean and split title
    const words = title
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3 && !stopWords.includes(word));

    // Use top 3-5 keywords
    return words.slice(0, 5).join(' ');
  }

  // Find articles about the same event/topic
  async findSimilarCoverage(title, publishDate) {
    if (!this.apiKey) {
      return [];
    }

    try {
      const searchTerms = await this.extractSearchTerms(title);
      
      // Calculate date range (same day +/- 1 day)
      const targetDate = new Date(publishDate);
      const fromDate = new Date(targetDate);
      fromDate.setDate(fromDate.getDate() - 1);
      const toDate = new Date(targetDate);
      toDate.setDate(toDate.getDate() + 1);

      const response = await axios.get(`${this.baseUrl}/everything`, {
        params: {
          q: searchTerms,
          from: fromDate.toISOString().split('T')[0],
          to: toDate.toISOString().split('T')[0],
          language: 'en',
          sortBy: 'relevancy',
          pageSize: 5,
          apiKey: this.apiKey
        },
        timeout: 5000
      });

      if (response.data.status === 'ok' && response.data.articles) {
        return response.data.articles.slice(0, 4).map(article => ({
          title: article.title,
          url: article.url,
          source: article.source.name,
          publishedAt: article.publishedAt,
          description: article.description
        }));
      }

      return [];
    } catch (error) {
      console.error('NewsAPI similar coverage error:', error.message);
      return [];
    }
  }

  // Use Groq to analyze if articles are about the same topic
  async areArticlesSimilar(title1, title2) {
    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: 'Determine if these two article titles are about the same news story or topic. Respond with only "yes" or "no".'
          },
          {
            role: 'user',
            content: `Article 1: ${title1}\n\nArticle 2: ${title2}`
          }
        ],
        temperature: 0.1,
        max_tokens: 10
      });

      const answer = response.choices[0].message.content.trim().toLowerCase();
      return answer === 'yes';
    } catch (error) {
      console.error('Groq similarity check error:', error.message);
      // Fallback to simple word matching
      const words1 = new Set(title1.toLowerCase().split(/\s+/));
      const words2 = new Set(title2.toLowerCase().split(/\s+/));
      const intersection = new Set([...words1].filter(x => words2.has(x)));
      return intersection.size >= 3; // At least 3 words in common
    }
  }
}

module.exports = new NewsAPIService();