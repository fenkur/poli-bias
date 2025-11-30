const Groq = require('groq-sdk');

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

class GroqService {
  // Main analysis function - uses Groq to analyze article
  static async analyzeArticle(articleData) {
    const { title, content, author, publishDate, source } = articleData;

    const systemPrompt = `You are an expert media analyst specializing in detecting bias, emotional framing, and distinguishing facts from opinions in news articles. Analyze articles objectively and provide detailed insights.`;

    const userPrompt = `
Analyze the following news article and provide a comprehensive analysis:

**Title:** ${title}
**Author:** ${author}
**Source:** ${source}
**Published:** ${publishDate}

**Content:**
${content.substring(0, 8000)} ${content.length > 8000 ? '...(truncated)' : ''}

Please provide your analysis in the following JSON format:
{
  "biasScore": <number 0-100, where 0 is far left, 50 is center, 100 is far right>,
  "biasExplanation": "<detailed explanation of the political lean and bias indicators>",
  "emotionalFraming": {
    "sentiment": "<positive/negative/neutral>",
    "emotions": ["<list of detected emotions like fear, anger, hope, etc>"],
    "description": "<explanation of how emotions are used>"
  },
  "factOpinion": {
    "factPercentage": <number 0-100>,
    "facts": ["<key factual claims>"],
    "opinions": ["<key opinion statements>"],
    "analysis": "<explanation of the fact/opinion balance>"
  },
  "summary": "<3-4 sentence neutral summary of the article>",
  "keyFindings": ["<list of 3-5 most important insights>"]
}

Be specific, cite examples from the text, and maintain objectivity in your analysis.`;

    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.3-70b-versatile', // Fast and accurate model
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.3,
        max_tokens: 2000
      });

      const analysisText = response.choices[0].message.content;
      const analysis = JSON.parse(analysisText);

      return {
        biasScore: analysis.biasScore || 50,
        biasExplanation: analysis.biasExplanation || 'Unable to determine bias.',
        emotionalFraming: analysis.emotionalFraming || {},
        factOpinion: analysis.factOpinion || {},
        summary: analysis.summary || 'Summary not available.',
        keyFindings: analysis.keyFindings || []
      };

    } catch (error) {
      console.error('Groq API Error:', error);
      throw new Error(`Failed to analyze article: ${error.message}`);
    }
  }

  // Generate article summary only (faster/cheaper for cached bias scores)
  static async summarizeArticle(title, content) {
    const prompt = `Summarize this news article in 3-4 sentences, staying neutral and objective:

Title: ${title}

Content: ${content.substring(0, 4000)}`;

    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant', // Fastest model for summaries
        messages: [
          { role: 'system', content: 'You are a neutral news summarizer.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 200
      });

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error('Groq Summarization Error:', error);
      return 'Summary not available.';
    }
  }

  // Extract key quotes from article
  static async extractKeyQuotes(content) {
    const prompt = `Extract the 3-5 most important or revealing quotes from this article. Return only the quotes as a JSON array:

${content.substring(0, 4000)}`;

    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: prompt }],
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 300
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.quotes || [];
    } catch (error) {
      console.error('Quote extraction error:', error);
      return [];
    }
  }

  // Compare article with related sources
  static async compareWithSources(mainArticle, relatedSources) {
    if (!relatedSources || relatedSources.length === 0) {
      return 'No related sources available for comparison.';
    }

    const sourceSummaries = relatedSources
      .slice(0, 3) // Limit to 3 sources
      .map((s, i) => `Source ${i + 1} (${s.source}): ${s.title}`)
      .join('\n');

    const prompt = `Compare how these different sources are covering the same story:

Main Article: ${mainArticle.title}
${mainArticle.summary}

Related Sources:
${sourceSummaries}

Provide a brief comparison of perspectives and any notable differences in coverage (2-3 sentences).`;

    try {
      const response = await groq.chat.completions.create({
        model: 'llama-3.1-8b-instant',
        messages: [
          { role: 'system', content: 'You are a media analyst comparing news coverage.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.4,
        max_tokens: 250
      });

      return response.choices[0].message.content.trim();
    } catch (error) {
      console.error('Source comparison error:', error);
      return 'Unable to compare sources.';
    }
  }
}

module.exports = GroqService;