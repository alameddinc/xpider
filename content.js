let processedTweets = new Set();
let collectedTweets = [];
let isCollecting = false;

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

function collectVisibleTweets() {
  const tweets = document.querySelectorAll('[data-testid="tweet"]');
  const newTweets = [];
  
  tweets.forEach(tweetElement => {
    const tweetData = extractTweetData(tweetElement);
    if (tweetData) {
      newTweets.push(tweetData);
      collectedTweets.push(tweetData);
    }
  });
  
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
    } else {
      console.error('Failed to save tweets:', response?.error);
    }
  });
}

function startCollection() {
  if (isCollecting) return;
  
  isCollecting = true;
  console.log('Starting tweet collection...');
  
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