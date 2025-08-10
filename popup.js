document.addEventListener('DOMContentLoaded', async () => {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getDeviceId' });
    document.getElementById('deviceId').textContent = response.deviceId;
    
    updateStats();
    setInterval(updateStats, 5000);
  } catch (error) {
    console.error('Error loading device ID:', error);
    document.getElementById('deviceId').textContent = 'Error loading';
  }
});

async function updateStats() {
  const stats = await chrome.storage.local.get(['sessionCount', 'todayCount', 'lastSync']);
  
  document.getElementById('sessionCount').textContent = stats.sessionCount || 0;
  document.getElementById('todayCount').textContent = stats.todayCount || 0;
  
  if (stats.lastSync) {
    const lastSyncDate = new Date(stats.lastSync);
    const now = new Date();
    const diff = Math.floor((now - lastSyncDate) / 1000);
    
    if (diff < 60) {
      document.getElementById('lastSync').textContent = `${diff}s ago`;
    } else if (diff < 3600) {
      document.getElementById('lastSync').textContent = `${Math.floor(diff / 60)}m ago`;
    } else {
      document.getElementById('lastSync').textContent = `${Math.floor(diff / 3600)}h ago`;
    }
  } else {
    document.getElementById('lastSync').textContent = 'Never';
  }
}

document.getElementById('exportBtn').addEventListener('click', async () => {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getDeviceId' });
    const deviceId = response.deviceId;
    const today = new Date().toISOString().split('T')[0];
    
    const apiResponse = await fetch(`http://localhost:3000/api/tweets?device_id=${deviceId}&date=${today}`);
    const data = await apiResponse.json();
    
    if (data.success && data.tweets.length > 0) {
      const csvContent = convertToCSV(data.tweets);
      downloadCSV(csvContent, `tweets_${today}_${deviceId.substring(0, 8)}.csv`);
    } else {
      showError('No tweets found for today');
    }
  } catch (error) {
    console.error('Export error:', error);
    showError('Failed to export data');
  }
});

function convertToCSV(tweets) {
  const headers = [
    'Tweet ID',
    'Username',
    'Display Name',
    'Tweet Text',
    'Tweet Time',
    'Likes',
    'Replies',
    'Retweets',
    'Views',
    'URL',
    'Collected At'
  ];
  
  const rows = tweets.map(tweet => [
    tweet.tweet_id,
    tweet.username,
    tweet.display_name,
    `"${(tweet.tweet_text || '').replace(/"/g, '""')}"`,
    tweet.tweet_time,
    tweet.like_count,
    tweet.reply_count,
    tweet.retweet_count,
    tweet.view_count,
    tweet.tweet_url,
    tweet.created_at
  ]);
  
  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function showError(message) {
  const errorDiv = document.getElementById('error');
  errorDiv.textContent = message;
  errorDiv.style.display = 'block';
  setTimeout(() => {
    errorDiv.style.display = 'none';
  }, 3000);
}