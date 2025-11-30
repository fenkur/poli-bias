// Content script - runs on every webpage

// Listen for messages from the sidebar or background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'GET_PAGE_CONTENT') {
    const content = extractPageContent();
    sendResponse({ success: true, content });
  }
  return true;
});

// Extract article content from the current page
function extractPageContent() {
  // Try common article selectors
  const articleSelectors = [
    'article',
    '[role="article"]',
    '.article-content',
    '.post-content',
    'main article',
    '.entry-content',
    '[itemprop="articleBody"]',
    '.story-body',
    '.article-body'
  ];
  
  let articleElement = null;
  for (const selector of articleSelectors) {
    articleElement = document.querySelector(selector);
    if (articleElement) break;
  }
  
  // If no article element found, use main or body
  if (!articleElement) {
    articleElement = document.querySelector('main') || document.body;
  }
  
  // Extract title
  const title = document.querySelector('h1')?.textContent ||
                document.querySelector('[itemprop="headline"]')?.textContent ||
                document.title;
  
  // Extract paragraphs (filter out short ones)
  const paragraphs = Array.from(articleElement.querySelectorAll('p'))
    .map(p => p.textContent.trim())
    .filter(text => text.length > 30);
  
  const articleText = paragraphs.join('\n\n');
  
  // Extract metadata
  const metadata = extractMetadata();
  
  return {
    url: window.location.href,
    title: title?.trim() || 'Untitled',
    content: articleText,
    wordCount: articleText.split(/\s+/).length,
    ...metadata
  };
}

// Extract article metadata
function extractMetadata() {
  // Author
  const author = document.querySelector('[rel="author"]')?.textContent ||
                 document.querySelector('[itemprop="author"]')?.textContent ||
                 document.querySelector('.author')?.textContent ||
                 document.querySelector('[class*="byline"]')?.textContent ||
                 document.querySelector('meta[name="author"]')?.getAttribute('content') ||
                 'Unknown';
  
  // Publish date
  const timeElement = document.querySelector('time');
  const publishDate = timeElement?.getAttribute('datetime') ||
                      timeElement?.textContent ||
                      document.querySelector('[itemprop="datePublished"]')?.getAttribute('content') ||
                      document.querySelector('meta[property="article:published_time"]')?.getAttribute('content') ||
                      document.querySelector('[class*="date"]')?.textContent ||
                      'Unknown';
  
  // Source/Publication
  const source = document.querySelector('meta[property="og:site_name"]')?.getAttribute('content') ||
                 document.querySelector('[itemprop="publisher"]')?.textContent ||
                 new URL(window.location.href).hostname;
  
  // Description/Excerpt
  const description = document.querySelector('meta[name="description"]')?.getAttribute('content') ||
                      document.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
                      '';
  
  return {
    author: author.trim(),
    publishDate: publishDate.trim(),
    source: source.trim(),
    description: description.trim()
  };
}

// Optional: Highlight text on the page based on analysis
function highlightText(selector, color) {
  const elements = document.querySelectorAll(selector);
  elements.forEach(el => {
    el.style.backgroundColor = color;
    el.style.transition = 'background-color 0.3s';
  });
}