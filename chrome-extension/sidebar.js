// Sidebar logic

const analyzeBtn = document.getElementById('analyzeBtn');
const loading = document.getElementById('loading');
const results = document.getElementById('results');
const errorDiv = document.getElementById('error');

// Elements for displaying results
const biasScore = document.getElementById('biasScore');
const biasLabel = document.getElementById('biasLabel');
const biasProgress = document.getElementById('biasProgress');
const biasExplanation = document.getElementById('biasExplanation');
const emotionalFraming = document.getElementById('emotionalFraming');
const factOpinion = document.getElementById('factOpinion');
const summary = document.getElementById('summary');
const relatedSources = document.getElementById('relatedSources');

// Analyze button click handler
analyzeBtn.addEventListener('click', async () => {
  await analyzeCurrentPage();
});

// Main analysis function
async function analyzeCurrentPage() {
  try {
    // Reset UI
    showLoading();
    hideError();
    hideResults();
    
    // Get current tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.id) {
      throw new Error('No active tab found');
    }
    
    // Extract content from the page
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: 'GET_PAGE_CONTENT'
    });
    
    if (!response || !response.success) {
      throw new Error('Failed to extract page content');
    }
    
    const pageContent = response.content;
    
    // Check if content is sufficient
    if (!pageContent.content || pageContent.wordCount < 100) {
      throw new Error('Article content is too short or could not be extracted. Make sure you\'re on a news article page.');
    }
    
    // Send to backend for analysis
    const analysis = await sendToBackend(pageContent);
    
    // Display results
    displayResults(analysis);
    
  } catch (error) {
    console.error('Analysis error:', error);
    showError(error.message);
  } finally {
    hideLoading();
  }
}

// Send content to backend API
async function sendToBackend(pageContent) {
  // Replace with your actual backend endpoint
  const API_ENDPOINT = 'http://localhost:3000/api/analyze';
  
  const response = await fetch(API_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(pageContent)
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || `API error: ${response.status}`);
  }
  
  return await response.json();
}

// Display analysis results
function displayResults(analysis) {
  // Bias Score
  biasScore.textContent = analysis.biasScore || '--';
  biasLabel.textContent = getBiasLabel(analysis.biasScore);
  biasProgress.style.width = `${analysis.biasScore}%`;
  biasExplanation.textContent = analysis.biasExplanation || 'No explanation available';
  
  // Emotional Framing
  if (analysis.emotionalFraming) {
    emotionalFraming.innerHTML = formatEmotionalFraming(analysis.emotionalFraming);
  }
  
  // Fact vs Opinion
  if (analysis.factOpinion) {
    factOpinion.innerHTML = formatFactOpinion(analysis.factOpinion);
  }
  
  // Summary
  summary.textContent = analysis.summary || 'No summary available';
  
  // Related Sources
  if (analysis.relatedSources && analysis.relatedSources.length > 0) {
    relatedSources.innerHTML = analysis.relatedSources
      .map(source => createSourceElement(source))
      .join('');
  } else {
    relatedSources.innerHTML = '<p style="color: #6c757d; font-size: 14px;">No related sources found</p>';
  }
  
  showResults();
}

// Get bias label based on score (0-100 scale)
function getBiasLabel(score) {
  if (score < 20) return 'Left';
  if (score < 40) return 'Center-Left';
  if (score < 60) return 'Center';
  if (score < 80) return 'Center-Right';
  return 'Right';
}

// Format emotional framing data
function formatEmotionalFraming(data) {
  if (typeof data === 'string') return data;
  
  let html = '';
  if (data.sentiment) {
    html += `<p><strong>Sentiment:</strong> ${data.sentiment}</p>`;
  }
  if (data.emotions && data.emotions.length > 0) {
    html += '<div style="margin-top: 8px;">';
    data.emotions.forEach(emotion => {
      html += `<span class="tag">${emotion}</span>`;
    });
    html += '</div>';
  }
  if (data.description) {
    html += `<p style="margin-top: 8px;">${data.description}</p>`;
  }
  
  return html || '<p>No emotional framing detected</p>';
}

// Format fact vs opinion data
function formatFactOpinion(data) {
  if (typeof data === 'string') return data;
  
  let html = '';
  
  if (data.factPercentage !== undefined) {
    html += `<p><strong>Fact:</strong> ${data.factPercentage}% | <strong>Opinion:</strong> ${100 - data.factPercentage}%</p>`;
  }
  
  if (data.facts && data.facts.length > 0) {
    html += '<div style="margin-top: 12px;"><strong>Facts:</strong></div>';
    data.facts.forEach(fact => {
      html += `<span class="tag fact">${fact}</span>`;
    });
  }
  
  if (data.opinions && data.opinions.length > 0) {
    html += '<div style="margin-top: 12px;"><strong>Opinions:</strong></div>';
    data.opinions.forEach(opinion => {
      html += `<span class="tag opinion">${opinion}</span>`;
    });
  }
  
  return html || '<p>Unable to analyze fact vs opinion</p>';
}

// Create related source element
function createSourceElement(source) {
  const domain = extractDomain(source.url);
  const initial = domain.charAt(0).toUpperCase();
  
  return `
    <a href="${source.url}" target="_blank" class="related-source">
      <div class="source-icon">${initial}</div>
      <div class="source-info">
        <div class="source-title">${escapeHtml(source.title)}</div>
        <div class="source-domain">${escapeHtml(domain)}</div>
      </div>
    </a>
  `;
}

// Extract domain from URL
function extractDomain(url) {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return 'Unknown';
  }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// UI helper functions
function showLoading() {
  loading.classList.add('active');
  analyzeBtn.disabled = true;
}

function hideLoading() {
  loading.classList.remove('active');
  analyzeBtn.disabled = false;
}

function showResults() {
  results.classList.add('active');
}

function hideResults() {
  results.classList.remove('active');
}

function showError(message) {
  errorDiv.textContent = `Error: ${message}`;
  errorDiv.classList.add('active');
}

function hideError() {
  errorDiv.classList.remove('active');
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === 'ANALYZE_PAGE') {
    analyzeCurrentPage();
  }
});