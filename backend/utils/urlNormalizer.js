/**
 * Normalize URL to canonical form for consistent cache lookups
 * Removes tracking parameters, fragments, and normalizes structure
 */
function normalizeUrl(url) {
  try {
    const urlObj = new URL(url);
    
    // Remove common tracking parameters
    const trackingParams = [
      'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
      'fbclid', 'gclid', 'ref', 'source', 'campaign',
      'mc_cid', 'mc_eid', '_ga', 'clickid'
    ];
    
    trackingParams.forEach(param => {
      urlObj.searchParams.delete(param);
    });
    
    // Remove fragment
    urlObj.hash = '';
    
    // Remove trailing slash
    urlObj.pathname = urlObj.pathname.replace(/\/$/, '');
    
    // Remove www. for consistency
    urlObj.hostname = urlObj.hostname.replace(/^www\./, '');
    
    // Sort query parameters for consistency
    urlObj.searchParams.sort();
    
    return urlObj.toString();
  } catch (error) {
    console.error('URL normalization error:', error.message);
    return url; // Return original if normalization fails
  }
}

/**
 * Extract canonical URL from common patterns
 */
function extractCanonicalUrl(url) {
  try {
    const urlObj = new URL(url);
    
    // Handle AMP URLs
    if (urlObj.hostname.includes('amp.')) {
      urlObj.hostname = urlObj.hostname.replace('amp.', '');
    }
    if (urlObj.pathname.includes('/amp/')) {
      urlObj.pathname = urlObj.pathname.replace('/amp/', '/');
    }
    
    // Handle mobile URLs
    if (urlObj.hostname.startsWith('m.')) {
      urlObj.hostname = urlObj.hostname.replace(/^m\./, '');
    }
    
    return normalizeUrl(urlObj.toString());
  } catch (error) {
    return normalizeUrl(url);
  }
}

/**
 * Check if two URLs are likely the same article
 */
function isSameArticle(url1, url2) {
  const normalized1 = normalizeUrl(url1);
  const normalized2 = normalizeUrl(url2);
  
  return normalized1 === normalized2;
}

/**
 * Extract domain from URL
 */
function extractDomain(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
}

module.exports = {
  normalizeUrl,
  extractCanonicalUrl,
  isSameArticle,
  extractDomain
};