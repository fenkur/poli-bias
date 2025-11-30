const axios = require('axios');

class DuckDuckGoService {
  constructor() {
    // DuckDuckGo Instant Answer API (free, no API key needed)
    this.instantAnswerUrl = 'https://api.duckduckgo.com/';
    // For HTML scraping approach (more results but requires parsing)
    this.searchUrl = 'https://html.duckduckgo.com/html/';
  }

  // Search for related articles using DuckDuckGo
  async searchRelatedArticles(query, limit = 5) {
    try {
      // Use the instant answer API
      const response = await axios.get(this.instantAnswerUrl, {
        params: {
          q: query,
          format: 'json',
          no_html: 1,
          skip_disambig: 1
        },
        timeout: 5000,
        headers: {
          'User-Agent': 'News-Bias-Analyzer/1.0'
        }
      });

      const data = response.data;
      const results = [];

      // Extract related topics
      if (data.RelatedTopics && Array.isArray(data.RelatedTopics)) {
        for (const topic of data.RelatedTopics.slice(0, limit)) {
          if (topic.FirstURL && topic.Text) {
            results.push({
              title: this.extractTitle(topic.Text),
              url: topic.FirstURL,
              description: topic.Text,
              source: this.extractDomain(topic.FirstURL)
            });
          }
        }
      }

      return results;
    } catch (error) {
      console.error('DuckDuckGo search error:', error.message);
      return [];
    }
  }

  // Alternative: Search for news articles specifically
  async searchNews(query, limit = 5) {
    try {
      // Add "news" to query for better results
      const newsQuery = `${query} news`;
      
      const response = await axios.get(this.instantAnswerUrl, {
        params: {
          q: newsQuery,
          format: 'json',
          no_html: 1
        },
        timeout: 5000,
        headers: {
          'User-Agent': 'News-Bias-Analyzer/1.0'
        }
      });

      const data = response.data;
      const results = [];

      // Look for news-related results
      if (data.RelatedTopics) {
        for (const topic of data.RelatedTopics) {
          // Handle both direct topics and nested topics
          if (topic.FirstURL && topic.Text) {
            if (this.isNewsUrl(topic.FirstURL)) {
              results.push({
                title: this.extractTitle(topic.Text),
                url: topic.FirstURL,
                description: topic.Text,
                source: this.extractDomain(topic.FirstURL)
              });
            }
          } else if (topic.Topics && Array.isArray(topic.Topics)) {
            // Handle nested topics
            for (const subTopic of topic.Topics) {
              if (subTopic.FirstURL && this.isNewsUrl(subTopic.FirstURL)) {
                results.push({
                  title: this.extractTitle(subTopic.Text),
                  url: subTopic.FirstURL,
                  description: subTopic.Text,
                  source: this.extractDomain(subTopic.FirstURL)
                });
              }
            }
          }
          
          if (results.length >= limit) break;
        }
      }

      return results.slice(0, limit);
    } catch (error) {
      console.error('DuckDuckGo news search error:', error.message);
      return [];
    }
  }

  // Check if URL is from a news site
  isNewsUrl(url) {
    const newsDomains = [
      'cnn.com', 'bbc.com', 'reuters.com', 'apnews.com', 'nytimes.com',
      'washingtonpost.com', 'theguardian.com', 'npr.org', 'foxnews.com',
      'nbcnews.com', 'abcnews.go.com', 'cbsnews.com', 'usatoday.com',
      'wsj.com', 'bloomberg.com', 'politico.com', 'thehill.com',
      'time.com', 'newsweek.com', 'axios.com', 'vox.com', 'vice.com'
    ];

    try {
      const domain = new URL(url).hostname.replace('www.', '');
      return newsDomains.some(newsDomain => 
        domain.includes(newsDomain) || domain.endsWith(newsDomain)
      );
    } catch {
      return false;
    }
  }

  // Extract clean title from text
  extractTitle(text) {
    // Remove extra whitespace and limit length
    const cleaned = text.replace(/\s+/g, ' ').trim();
    return cleaned.length > 100 ? cleaned.substring(0, 97) + '...' : cleaned;
  }

  // Extract domain from URL
  extractDomain(url) {
    try {
      const domain = new URL(url).hostname;
      return domain.replace('www.', '');
    } catch {
      return 'Unknown';
    }
  }

  // Generate search query from article title
  generateSearchQuery(title) {
    // Remove special characters and common words
    const stopWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at'];
    
    const words = title
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3 && !stopWords.includes(word));

    // Use top 5 keywords
    return words.slice(0, 5).join(' ');
  }

  // Find similar articles by title
  async findSimilarArticles(title, excludeUrl) {
    const searchQuery = this.generateSearchQuery(title);
    const results = await this.searchNews(searchQuery, 8);
    
    // Filter out the original article URL
    return results
      .filter(result => result.url !== excludeUrl)
      .slice(0, 5);
  }
}

module.exports = new DuckDuckGoService();