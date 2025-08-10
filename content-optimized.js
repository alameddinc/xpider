let processedTweets = new Set();
let tweetAnalyses = new Map();
let batchQueue = [];
let isProcessing = false;
const BATCH_SIZE = 10;
const BATCH_DELAY = 100;

// CSS injection
function injectStyles() {
  if (document.getElementById('tweet-analyzer-styles')) return;
  
  const style = document.createElement('style');
  style.id = 'tweet-analyzer-styles';
  style.textContent = `
    .tweet-sentiment-badge {
      position: absolute;
      top: 8px;
      right: 8px;
      padding: 3px 8px;
      border-radius: 10px;
      font-size: 11px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 3px;
      z-index: 10;
      cursor: help;
      transition: all 0.15s ease;
      box-shadow: 0 1px 2px rgba(0,0,0,0.1);
      animation: slideIn 0.2s ease;
      opacity: 0.95;
    }
    
    @keyframes slideIn {
      from {
        opacity: 0;
        transform: translateX(10px) scale(0.9);
      }
      to {
        opacity: 0.95;
        transform: translateX(0) scale(1);
      }
    }
    
    .tweet-sentiment-badge:hover {
      transform: scale(1.05);
      opacity: 1;
      box-shadow: 0 2px 4px rgba(0,0,0,0.15);
    }
    
    .sentiment-aggressive {
      background: linear-gradient(135deg, #FEE2E2, #FECACA);
      color: #DC2626;
      border: 1px solid #F87171;
    }
    
    .sentiment-funny {
      background: linear-gradient(135deg, #FED7AA, #FDBA74);
      color: #EA580C;
      border: 1px solid #FB923C;
    }
    
    .sentiment-troll {
      background: linear-gradient(135deg, #EDE9FE, #DDD6FE);
      color: #7C3AED;
      border: 1px solid #A78BFA;
    }
    
    .sentiment-informative {
      background: linear-gradient(135deg, #CFFAFE, #A5F3FC);
      color: #0891B2;
      border: 1px solid #67E8F9;
    }
    
    .sentiment-positive {
      background: linear-gradient(135deg, #DCFCE7, #BBF7D0);
      color: #16A34A;
      border: 1px solid #86EFAC;
    }
    
    .sentiment-negative {
      background: linear-gradient(135deg, #FEE2E2, #FECACA);
      color: #B91C1C;
      border: 1px solid #FCA5A5;
    }
    
    .sentiment-neutral {
      background: linear-gradient(135deg, #F3F4F6, #E5E7EB);
      color: #6B7280;
      border: 1px solid #D1D5DB;
    }
    
    .sentiment-loading {
      background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
      background-size: 200% 100%;
      animation: loading 1s infinite;
      color: #999;
      border: 1px solid #ddd;
    }
    
    @keyframes loading {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    
    .confidence-indicator {
      font-size: 9px;
      opacity: 0.8;
      margin-left: 2px;
    }
  `;
  document.head.appendChild(style);
}

// Badge ekleme fonksiyonu
function addSentimentBadge(tweetElement, analysis) {
  if (tweetElement.querySelector('.tweet-sentiment-badge')) return;
  
  const badge = document.createElement('div');
  badge.className = `tweet-sentiment-badge sentiment-${analysis.category}`;
  
  const confidence = Math.round(analysis.confidence * 100);
  badge.innerHTML = `${analysis.label} <span class="confidence-indicator">${confidence}%</span>`;
  badge.title = `Kategori: ${analysis.category}\nGüven: ${confidence}%\nMetod: ${analysis.method || 'local'}`;
  
  tweetElement.style.position = 'relative';
  tweetElement.appendChild(badge);
}

// Loading badge
function addLoadingBadge(tweetElement) {
  if (tweetElement.querySelector('.tweet-sentiment-badge')) return;
  
  const badge = document.createElement('div');
  badge.className = 'tweet-sentiment-badge sentiment-loading';
  badge.innerHTML = '⏳';
  badge.title = 'Analiz ediliyor...';
  
  tweetElement.style.position = 'relative';
  tweetElement.appendChild(badge);
}

// Tweet ID çıkarma
function extractTweetId(tweetElement) {
  const link = Array.from(tweetElement.querySelectorAll('a'))
    .find(a => a.href && a.href.includes('/status/'));
  if (link) {
    const match = link.href.match(/\/status\/(\d+)/);
    return match ? match[1] : null;
  }
  return null;
}

// Tweet verisi çıkarma
function extractTweetData(tweetElement) {
  const tweetId = extractTweetId(tweetElement);
  if (!tweetId) return null;
  
  const tweetTextElement = tweetElement.querySelector('[data-testid="tweetText"]');
  const tweetText = tweetTextElement?.textContent || '';
  
  const authorElement = tweetElement.querySelector('[data-testid="User-Name"]');
  const username = authorElement?.querySelector('a')?.getAttribute('href')?.split('/')[1] || '';
  
  return {
    tweet_id: tweetId,
    tweet_text: tweetText,
    username: username,
    element: tweetElement
  };
}

// Batch analiz işleme
async function processBatch() {
  if (isProcessing || batchQueue.length === 0) return;
  
  isProcessing = true;
  const batch = batchQueue.splice(0, BATCH_SIZE);
  
  try {
    const response = await fetch('http://localhost:3000/api/analyze-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tweets: batch.map(item => ({
          tweet_id: item.tweet_id,
          tweet_text: item.tweet_text,
          username: item.username
        }))
      })
    });
    
    const result = await response.json();
    
    if (result.success && result.analyses) {
      result.analyses.forEach((analysis, index) => {
        const item = batch[index];
        
        // Cache'e kaydet
        tweetAnalyses.set(item.tweet_id, analysis);
        
        // Loading badge'i kaldır
        const loadingBadge = item.element.querySelector('.sentiment-loading');
        if (loadingBadge) {
          loadingBadge.remove();
        }
        
        // Gerçek badge ekle
        addSentimentBadge(item.element, analysis);
      });
    }
  } catch (error) {
    console.error('Batch analysis failed:', error);
    
    // Hata durumunda default badge
    batch.forEach(item => {
      const loadingBadge = item.element.querySelector('.sentiment-loading');
      if (loadingBadge) {
        loadingBadge.className = 'tweet-sentiment-badge sentiment-neutral';
        loadingBadge.innerHTML = '😐 <span class="confidence-indicator">?</span>';
        loadingBadge.title = 'Analiz başarısız';
      }
    });
  } finally {
    isProcessing = false;
    
    // Kalan batch varsa işle
    if (batchQueue.length > 0) {
      setTimeout(processBatch, BATCH_DELAY);
    }
  }
}

// Tweet toplama ve analiz
function collectAndAnalyzeTweets() {
  const tweets = document.querySelectorAll('[data-testid="tweet"]');
  
  tweets.forEach(tweetElement => {
    const tweetId = extractTweetId(tweetElement);
    
    if (!tweetId || processedTweets.has(tweetId)) {
      // Zaten işlenmiş tweet, cache'den badge ekle
      if (tweetId && tweetAnalyses.has(tweetId) && !tweetElement.querySelector('.tweet-sentiment-badge')) {
        addSentimentBadge(tweetElement, tweetAnalyses.get(tweetId));
      }
      return;
    }
    
    processedTweets.add(tweetId);
    
    const tweetData = extractTweetData(tweetElement);
    if (!tweetData || !tweetData.tweet_text) return;
    
    // Loading badge ekle
    addLoadingBadge(tweetElement);
    
    // Batch queue'ya ekle
    batchQueue.push(tweetData);
  });
  
  // Batch işlemeyi başlat
  if (batchQueue.length > 0 && !isProcessing) {
    setTimeout(processBatch, BATCH_DELAY);
  }
}

// Debounce fonksiyonu
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Optimized scroll handler
const optimizedScrollHandler = debounce(() => {
  collectAndAnalyzeTweets();
}, 200);

// Ana başlatma fonksiyonu
function initializeAnalyzer() {
  console.log('🚀 Twitter Sentiment Analyzer başlatıldı (Optimized Version)');
  
  injectStyles();
  collectAndAnalyzeTweets();
  
  // MutationObserver - performans optimizasyonu ile
  const observer = new MutationObserver(debounce(() => {
    collectAndAnalyzeTweets();
  }, 100));
  
  // Sadece tweet container'ı gözlemle
  const targetNode = document.querySelector('main') || document.body;
  observer.observe(targetNode, {
    childList: true,
    subtree: true,
    attributes: false,
    characterData: false
  });
  
  // Scroll event listener
  window.addEventListener('scroll', optimizedScrollHandler, { passive: true });
  
  // İlk yükleme için bekle
  setTimeout(collectAndAnalyzeTweets, 1000);
  
  // Periyodik kontrol (10 saniyede bir)
  setInterval(() => {
    collectAndAnalyzeTweets();
  }, 10000);
}

// Sayfa yüklendiğinde başlat
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeAnalyzer);
} else {
  setTimeout(initializeAnalyzer, 1000);
}

// Tweet verilerini backend'e gönderme (opsiyonel)
function sendTweetsToBackground(tweets) {
  if (chrome.runtime && chrome.runtime.sendMessage) {
    chrome.runtime.sendMessage({
      action: 'saveTweets',
      tweets: tweets
    });
  }
}

// Performance monitoring
let performanceStats = {
  analyzedCount: 0,
  startTime: Date.now(),
  getStats() {
    const elapsed = (Date.now() - this.startTime) / 1000;
    const rate = this.analyzedCount / elapsed;
    return {
      total: this.analyzedCount,
      timeElapsed: elapsed,
      tweetsPerSecond: rate.toFixed(2),
      cacheSize: tweetAnalyses.size,
      queueSize: batchQueue.length
    };
  }
};

// Console'da performans göster
setInterval(() => {
  const stats = performanceStats.getStats();
  console.log('📊 Performans:', stats);
}, 30000);