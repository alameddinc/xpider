let deviceId = null;
const API_ENDPOINT = 'http://localhost:3000/api/tweets';

async function getOrCreateDeviceId() {
  const result = await chrome.storage.local.get(['deviceId']);
  if (result.deviceId) {
    deviceId = result.deviceId;
  } else {
    deviceId = generateDeviceId();
    await chrome.storage.local.set({ deviceId });
  }
  return deviceId;
}

function generateDeviceId() {
  return 'device_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

chrome.runtime.onInstalled.addListener(async () => {
  await getOrCreateDeviceId();
  console.log('Twitter Data Collector installed. Device ID:', deviceId);
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveTweets') {
    saveTweetsToDatabase(request.tweets)
      .then(response => sendResponse({ success: true, response }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
  
  if (request.action === 'getDeviceId') {
    getOrCreateDeviceId().then(id => sendResponse({ deviceId: id }));
    return true;
  }
});

async function saveTweetsToDatabase(tweets) {
  const deviceId = await getOrCreateDeviceId();
  const enrichedTweets = tweets.map(tweet => ({
    ...tweet,
    device_id: deviceId,
    created_at: new Date().toISOString()
  }));

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ tweets: enrichedTweets })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error saving tweets:', error);
    throw error;
  }
}