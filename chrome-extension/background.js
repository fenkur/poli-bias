// Background service worker for handling API calls and extension logic

// Handle extension icon click - open sidebar
chrome.action.onClicked.addListener(async (tab) => {
  await chrome.sidePanel.open({ windowId: tab.windowId });
  
  // Send message to sidebar to start analysis
  chrome.runtime.sendMessage({
    type: 'ANALYZE_PAGE',
    tabId: tab.id,
    url: tab.url
  });
});

// Listen for messages from content script or sidebar
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'EXTRACT_CONTENT') {
    handleContentExtraction(request, sendResponse);
    return true; // Keep channel open for async response
  }
  
  if (request.type === 'ANALYZE_ARTICLE') {
    handleAnalysis(request, sendResponse);
    return true;
  }
});

// Extract content from the current tab
async function handleContentExtraction(request, sendResponse) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Inject content script and get page content
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      function: extractArticleContent
    });
    
    sendResponse({ success: true, content: results[0].result });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

// Function injected into page to extract content
function extractArticleContent() {
  // Try to find article content using common selectors
  const selectors = [
    'article',
    '[role="article"]',
    '.article-content',
    '.post-content',
    'main article',
    '.entry-content'
  ];
  
  let articleElement = null;
  for (const selector of selectors) {
    articleElement = document.querySelector(selector);
    if (articleElement) break;
  }
  
  // Fallback to body if no article found
  const content = articleElement || document.body;
  
  // Extract text, title, and metadata
  const title = document.querySelector('h1')?.textContent || document.title;
  const paragraphs = Array.from(content.querySelectorAll('p'))
    .map(p => p.textContent.trim())
    .filter(text => text.length > 50); // Filter out short paragraphs
  
  const articleText = paragraphs.join('\n\n');
  
  // Get metadata
  const author = document.querySelector('[rel="author"]')?.textContent ||
                 document.querySelector('.author')?.textContent ||
                 document.querySelector('[class*="author"]')?.textContent ||
                 'Unknown';
  
  const publishDate = document.querySelector('time')?.getAttribute('datetime') ||
                      document.querySelector('[class*="date"]')?.textContent ||
                      'Unknown';
  
  return {
    url: window.location.href,
    title: title.trim(),
    author: author.trim(),
    publishDate: publishDate.trim(),
    content: articleText,
    wordCount: articleText.split(/\s+/).length
  };
}

// Send content to backend API for analysis
async function handleAnalysis(request, sendResponse) {
  try {
    const { url, content, title } = request;
    
    // Replace with your actual backend API endpoint
    const API_ENDPOINT = 'http://localhost:3000/api/analyze';
    
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url,
        title,
        content
      })
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const analysis = await response.json();
    
    // Cache the result in Chrome storage
    await chrome.storage.local.set({
      [url]: {
        analysis,
        timestamp: Date.now()
      }
    });
    
    sendResponse({ success: true, analysis });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

// Check if analysis exists in local cache
async function getCachedAnalysis(url) {
  const result = await chrome.storage.local.get(url);
  if (result[url]) {
    const cached = result[url];
    const ageInDays = (Date.now() - cached.timestamp) / (1000 * 60 * 60 * 24);
    
    // Return cached result if less than 7 days old
    if (ageInDays < 7) {
      return cached.analysis;
    }
  }
  return null;
}