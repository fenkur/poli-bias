# 🗳️ Poli-Bias: News Bias Analyzer

An intelligent Chrome extension that uses AI to analyze news articles for political bias, emotional framing, fact vs. opinion detection, and provides neutral summaries with cross-source comparisons.

## ✨ Features

- **📊 Bias Detection**: Analyzes political lean on a 0-100 scale (left to right)
- **😊 Emotional Framing**: Identifies sentiment and emotional language used
- **📝 Fact vs Opinion**: Distinguishes between factual claims and opinion statements
- **📄 Neutral Summaries**: Generates objective 3-4 sentence summaries
- **🔗 Cross-Source Comparison**: Finds related articles from different sources
- **💾 Smart Caching**: Database-backed caching reduces API costs by 80-90%
- **⚡ Fast Analysis**: Powered by Groq's lightning-fast LLM inference

## 📸 Demo

### CNN Analysis Results
<p align="center">
  <img src="https://github.com/fenkur/poli-bias/blob/main/poli-bias-result-1.png" width="30%" />
  <img src="https://github.com/fenkur/poli-bias/blob/main/poli-bias-result-2.png" width="30%" />
  <img src="https://github.com/fenkur/poli-bias/blob/main/poli-bias-result-3.png" width="30%" />
</p>

### Fox News Analysis Results
<p align="center">
  <img src="https://github.com/fenkur/poli-bias/blob/main/poli-bias-result-4.png" width="30%" />
  <img src="https://github.com/fenkur/poli-bias/blob/main/poli-bias-result-5.png" width="30%" />
  <img src="https://github.com/fenkur/poli-bias/blob/main/poli-bias-result-6.png" width="30%" />
</p>

*See the extension in action analyzing articles from CNN (left-leaning) and Fox News (right-leaning) with detailed bias scores, emotional framing, and cross-source comparisons.*

## 🏗️ Architecture

```
poli-bias/
├── chrome-extension/          # Frontend Chrome Extension
│   ├── manifest.json         # Extension configuration
│   ├── background.js         # Service worker
│   ├── content.js           # Content extraction
│   ├── sidebar.html         # UI interface
│   ├── sidebar.js           # UI logic
│
└── backend/                  # Backend API Server
    ├── server.js            # Express server
    ├── config/
    │   └── database.js      # PostgreSQL connection
    ├── models/
    │   └── Analysis.js      # Database model
    ├── services/
    │   ├── groq.service.js    # Groq AI integration
    │   ├── newsapi.service.js   # NewsAPI integration
    │   └── duckduckgo.service.js # DuckDuckGo search
    ├── utils/
    │   ├── contentHash.js   # Content hashing
    │   └── urlNormalizer.js # URL normalization
    └── routes/
        └── analyze.routes.js # API endpoints
```

## 🚀 Getting Started

### Prerequisites

- Node.js (v16 or higher)
- PostgreSQL (v12 or higher)
- Chrome Browser
- API Keys:
  - [Groq API Key](https://console.groq.com) (free tier available)
  - [NewsAPI Key](https://newsapi.org) (optional, 100 free requests/day)

### Backend Setup

1. **Navigate to backend folder**
   ```bash
   cd poli-bias/backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Setup PostgreSQL database**
   ```bash
   # Connect to PostgreSQL
   psql -U postgres
   
   # Create database
   CREATE DATABASE news_analyzer;
   
   # Connect to database
   \c news_analyzer;
   
   # Run the SQL setup script (see database_setup.sql in project root)
   \i path/to/database_setup.sql
   ```

4. **Configure environment variables**
   
   Create a `.env` file in the backend folder:
   ```env
   PORT=3000
   NODE_ENV=development
   
   # PostgreSQL
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=news_analyzer
   DB_USER=your_username
   DB_PASSWORD=your_password
   
   # Groq API
   GROQ_API_KEY=gsk_your-groq-api-key-here
   
   # NewsAPI (optional)
   NEWS_API_KEY=your-newsapi-key-here
   
   # Cache Settings
   CACHE_TTL_DAYS=7
   ```

5. **Start the server**
   ```bash
   # Development mode (auto-restart)
   npm run dev
   
   # Production mode
   npm start
   ```

   Server will run on `http://localhost:3000`

### Chrome Extension Setup

1. **Open Chrome Extensions page**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top-right)

2. **Load the extension**
   - Click "Load unpacked"
   - Select the `poli-bias/chrome-extension` folder

3. **Verify installation**
   - You should see the Poli-Bias icon in your extensions toolbar
   - Click the icon to open the sidebar

4. **Update API endpoint (if needed)**
   
   If your backend is not running on `localhost:3000`, update these files:
   - `chrome-extension/background.js` (line ~81)
   - `chrome-extension/sidebar.js` (line ~47)
   
   Change:
   ```javascript
   const API_ENDPOINT = 'http://localhost:3000/api/analyze';
   ```

## 📖 Usage

1. **Navigate to a news article** (tested on CNN, Fox News, and other major sites)
2. **Click the Poli-Bias extension icon** in your Chrome toolbar
3. **Click "Analyze Current Page"** in the sidebar
4. **View the analysis results**:
   - Bias score and explanation
   - Emotional framing analysis
   - Fact vs opinion breakdown
   - Neutral summary
   - Related articles from other sources

## 🔌 API Endpoints

### `POST /api/analyze`
Analyze a news article (checks cache first, then performs AI analysis)

**Request Body:**
```json
{
  "url": "https://example.com/article",
  "title": "Article Title",
  "content": "Full article text...",
  "author": "Author Name",
  "publishDate": "2024-01-01",
  "source": "Example News",
  "wordCount": 1500
}
```

**Response:**
```json
{
  "cached": false,
  "biasScore": 65,
  "biasExplanation": "Analysis explanation...",
  "emotionalFraming": {
    "sentiment": "negative",
    "emotions": ["fear", "anger"],
    "description": "Explanation..."
  },
  "factOpinion": {
    "factPercentage": 60,
    "facts": ["Fact 1", "Fact 2"],
    "opinions": ["Opinion 1"],
    "analysis": "Explanation..."
  },
  "summary": "Neutral summary...",
  "relatedSources": [...]
}
```

### `GET /api/analyze/:url`
Retrieve cached analysis by URL

### `GET /api/stats`
Get database statistics

### `DELETE /api/cleanup`
Remove expired cache entries (admin endpoint)

## 💰 Cost Optimization

The system uses multiple strategies to minimize API costs:

1. **Database Caching**: Analyses are cached for 7 days (configurable)
2. **Content Hashing**: Detects duplicate articles with different URLs
3. **URL Normalization**: Handles tracking parameters and AMP links
4. **Groq vs OpenAI**: Groq is ~100x cheaper than GPT-4

**Estimated Costs:**
- **Per fresh analysis**: ~$0.001 with Groq
- **With 90% cache hit rate**:
  - 1,000 analyses = ~$0.10
  - 10,000 analyses = ~$1.00

## 🛠️ Technology Stack

### Frontend (Chrome Extension)
- Vanilla JavaScript
- Chrome Extension Manifest V3
- Modern CSS

### Backend
- **Runtime**: Node.js + Express
- **Database**: PostgreSQL
- **AI**: Groq (Llama 3.3 70B & Llama 3.1 8B)
- **APIs**: NewsAPI, DuckDuckGo
- **Security**: Helmet, Rate Limiting

### AI Models Used
- `llama-3.3-70b-versatile`: Main bias analysis
- `llama-3.1-8b-instant`: Summaries & keyword extraction

## 🧪 Testing

Tested successfully on:
- ✅ CNN
- ✅ Fox News

## 🐛 Troubleshooting

### Extension can't extract content
- Make sure you're on a news article page
- Some sites use dynamic loading; refresh and try again
- Check browser console for errors

### Backend connection refused
- Verify the backend server is running (`npm run dev`)
- Check the API endpoint URL in the extension files
- Ensure PostgreSQL is running

### Database connection failed
- Verify PostgreSQL is running: `psql -U postgres -c "SELECT 1"`
- Check credentials in `.env` file
- Ensure the database exists: `psql -U postgres -l`

### Analysis fails
- Check Groq API key is valid
- Verify you haven't exceeded rate limits
- Check server logs for detailed error messages

## 🙏 Acknowledgments

- **AI Assistant**: Built with assistance from Claude (Anthropic)
- **Groq**: For providing fast and affordable LLM inference
- **NewsAPI**: For news article search capabilities
- **Open Source Community**: For the amazing libraries and tools

## 👨‍💻 Author

Created with the help of Claude AI Assistant by Anthropic.

---

**⚠️ Disclaimer**: This tool provides AI-generated analysis for educational purposes. Users should apply critical thinking and verify information independently. Bias scores are subjective assessments and should not be considered absolute truth.