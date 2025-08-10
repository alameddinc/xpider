let processedTweets = new Set();
let collectedTweets = [];
let isCollecting = false;
let tweetAnalyses = new Map();

function injectStyles() {
  if (document.getElementById('tweet-analyzer-styles')) return;
  
  const style = document.createElement('style');
  style.id = 'tweet-analyzer-styles';
  style.textContent = `
    .tweet-sentiment-badge {
      position: absolute;
      top: 8px;
      right: 8px;
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 4px;
      z-index: 10;
      cursor: pointer;
      transition: all 0.2s ease;
      box-shadow: 0 1px 3px rgba(0,0,0,0.12);
      animation: slideIn 0.3s ease;
    }
    
    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(10px);
      }
      to {
        opacity: 1;
        transform: translateX(0);
      }
    }
    
    .tweet-sentiment-badge:hover {
      transform: scale(1.05);
      box-shadow: 0 2px 6px rgba(0,0,0,0.15);
    }
    
    .sentiment-aggressive {
      background-color: #FEE2E2;
      color: #DC2626;
      border: 1px solid #FECACA;
    }
    
    .sentiment-funny {
      background-color: #FED7AA;
      color: #EA580C;
      border: 1px solid #FDBA74;
    }
    
    .sentiment-troll {
      background-color: #EDE9FE;
      color: #7C3AED;
      border: 1px solid #DDD6FE;
    }
    
    .sentiment-informative {
      background-color: #CFFAFE;
      color: #0891B2;
      border: 1px solid #A5F3FC;
    }
    
    .sentiment-positive {
      background-color: #DCFCE7;
      color: #16A34A;
      border: 1px solid #BBF7D0;
    }
    
    .sentiment-negative {
      background-color: #FEE2E2;
      color: #B91C1C;
      border: 1px solid #FECACA;
    }
    
    .sentiment-neutral {
      background-color: #F3F4F6;
      color: #6B7280;
      border: 1px solid #E5E7EB;
    }
    
    .tweet-enhanced {
      position: relative;
    }
    
    .sentiment-loading {
      background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
      background-size: 200% 100%;
      animation: loading 1.5s infinite;
      color: #999;
    }
    
    @keyframes loading {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
  `;
  document.head.appendChild(style);
}

function addSentimentBadge(tweetElement, analysis) {
  if (tweetElement.querySelector('.tweet-sentiment-badge')) return;
  
  tweetElement.classList.add('tweet-enhanced');
  tweetElement.style.position = 'relative';
  
  const badge = document.createElement('div');
  badge.className = `tweet-sentiment-badge sentiment-${analysis.category}`;
  badge.innerHTML = `${analysis.label}`;
  badge.title = `Confidence: ${Math.round(analysis.confidence * 100)}%`;
  
  tweetElement.appendChild(badge);
}

function addLoadingBadge(tweetElement) {
  if (tweetElement.querySelector('.tweet-sentiment-badge')) return;
  
  const badge = document.createElement('div');
  badge.className = 'tweet-sentiment-badge sentiment-loading';
  badge.innerHTML = '⏳ Analyzing...';
  
  tweetElement.appendChild(badge);
}

async function analyzeTweet(tweetData, tweetElement) {
  if (!tweetData.tweet_text) return;
  
  if (tweetAnalyses.has(tweetData.tweet_id)) {
    const analysis = tweetAnalyses.get(tweetData.tweet_id);
    addSentimentBadge(tweetElement, analysis);
    return;
  }
  
  addLoadingBadge(tweetElement);
  
  try {
    const response = await fetch('http://localhost:3000/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tweet_text: tweetData.tweet_text,
        username: tweetData.username
      })
    });
    
    const result = await response.json();
    
    if (result.success) {
      tweetAnalyses.set(tweetData.tweet_id, result.analysis);
      
      const loadingBadge = tweetElement.querySelector('.sentiment-loading');
      if (loadingBadge) {
        loadingBadge.remove();
      }
      
      addSentimentBadge(tweetElement, result.analysis);
    }
  } catch (error) {
    console.error('Failed to analyze tweet:', error);
    const loadingBadge = tweetElement.querySelector('.sentiment-loading');
    if (loadingBadge) {
      loadingBadge.className = 'tweet-sentiment-badge sentiment-neutral';
      loadingBadge.innerHTML = '😐 Unknown';
    }
  }
}

function extractTweetData(tweetElement) {
  try {
    const tweetId = extractTweetId(tweetElement);
    
    if (!tweetId || processedTweets.has(tweetId)) {
      return null;
    }

    const authorElement = tweetElement.querySelector('[data-testid="User-Name"]');
    const username = authorElement?.querySelector('a')?.getAttribute('href')?.split('/')[1] || '';
    const displayName = authorElement?.querySelector('span')?.textContent || '';
    
    const timeElement = tweetElement.querySelector('time');
    const tweetTime = timeElement?.getAttribute('datetime') || '';
    
    const tweetTextElement = tweetElement.querySelector('[data-testid="tweetText"]');
    const tweetText = tweetTextElement?.textContent || '';
    
    const likeButton = tweetElement.querySelector('[data-testid="like"]');
    const likeCount = extractCount(likeButton?.getAttribute('aria-label')) || 0;
    
    const replyButton = tweetElement.querySelector('[data-testid="reply"]');
    const replyCount = extractCount(replyButton?.getAttribute('aria-label')) || 0;
    
    const retweetButton = tweetElement.querySelector('[data-testid="retweet"]');
    const retweetCount = extractCount(retweetButton?.getAttribute('aria-label')) || 0;
    
    const analyticsElement = tweetElement.querySelector('[aria-label*="View post analytics"]');
    const viewCount = extractViewCount(analyticsElement) || 0;
    
    const tweetUrl = Array.from(tweetElement.querySelectorAll('a'))
      .find(a => a.href.includes('/status/'))?.href || '';

    processedTweets.add(tweetId);

    return {
      tweet_id: tweetId,
      username: username,
      display_name: displayName,
      tweet_text: tweetText,
      tweet_time: tweetTime,
      like_count: likeCount,
      reply_count: replyCount,
      retweet_count: retweetCount,
      view_count: viewCount,
      tweet_url: tweetUrl
    };
  } catch (error) {
    console.error('Error extracting tweet data:', error);
    return null;
  }
}

function extractTweetId(tweetElement) {
  const link = Array.from(tweetElement.querySelectorAll('a'))
    .find(a => a.href.includes('/status/'));
  if (link) {
    const match = link.href.match(/\/status\/(\d+)/);
    return match ? match[1] : null;
  }
  return null;
}

function extractCount(ariaLabel) {
  if (!ariaLabel) return 0;
  const match = ariaLabel.match(/(\d+(?:,\d+)*(?:\.\d+)?[KMB]?)/);
  if (match) {
    return parseFormattedNumber(match[1]);
  }
  return 0;
}

function extractViewCount(element) {
  if (!element) return 0;
  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel) {
    const match = ariaLabel.match(/(\d+(?:,\d+)*(?:\.\d+)?[KMB]?)\s+views?/i);
    if (match) {
      return parseFormattedNumber(match[1]);
    }
  }
  const textContent = element.textContent;
  if (textContent) {
    const match = textContent.match(/(\d+(?:,\d+)*(?:\.\d+)?[KMB]?)/);
    if (match) {
      return parseFormattedNumber(match[1]);
    }
  }
  return 0;
}

function parseFormattedNumber(str) {
  str = str.replace(/,/g, '');
  if (str.includes('K')) {
    return Math.round(parseFloat(str.replace('K', '')) * 1000);
  }
  if (str.includes('M')) {
    return Math.round(parseFloat(str.replace('M', '')) * 1000000);
  }
  if (str.includes('B')) {
    return Math.round(parseFloat(str.replace('B', '')) * 1000000000);
  }
  return parseInt(str) || 0;
}

async function collectVisibleTweets() {
  const tweets = document.querySelectorAll('[data-testid="tweet"]');
  const newTweets = [];
  
  for (const tweetElement of tweets) {
    const tweetData = extractTweetData(tweetElement);
    if (tweetData) {
      newTweets.push(tweetData);
      collectedTweets.push(tweetData);
      
      await analyzeTweet(tweetData, tweetElement);
    } else {
      const tweetId = extractTweetId(tweetElement);
      if (tweetId && tweetAnalyses.has(tweetId)) {
        addSentimentBadge(tweetElement, tweetAnalyses.get(tweetId));
      }
    }
  }
  
  if (newTweets.length > 0) {
    console.log(`Collected ${newTweets.length} new tweets`);
    sendTweetsToBackground(newTweets);
  }
}

function sendTweetsToBackground(tweets) {
  chrome.runtime.sendMessage({
    action: 'saveTweets',
    tweets: tweets
  }, response => {
    if (response && response.success) {
      console.log('Tweets saved successfully');
      
      chrome.storage.local.get(['sessionCount', 'todayCount'], (result) => {
        chrome.storage.local.set({
          sessionCount: (result.sessionCount || 0) + tweets.length,
          todayCount: (result.todayCount || 0) + tweets.length,
          lastSync: new Date().toISOString()
        });
      });
    } else {
      console.error('Failed to save tweets:', response?.error);
    }
  });
}

function startCollection() {
  if (isCollecting) return;
  
  isCollecting = true;
  console.log('Starting tweet collection with sentiment analysis...');
  
  injectStyles();
  collectVisibleTweets();
  
  const observer = new MutationObserver(() => {
    collectVisibleTweets();
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  let lastScrollPosition = 0;
  window.addEventListener('scroll', () => {
    const currentScrollPosition = window.pageYOffset;
    if (Math.abs(currentScrollPosition - lastScrollPosition) > 500) {
      collectVisibleTweets();
      lastScrollPosition = currentScrollPosition;
    }
  });
  
  setInterval(() => {
    collectVisibleTweets();
  }, 10000);
}

window.addEventListener('load', () => {
  setTimeout(() => {
    startCollection();
  }, 2000);
});

if (document.readyState === 'complete') {
  setTimeout(() => {
    startCollection();
  }, 2000);
}