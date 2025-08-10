const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { AdvancedTweetAnalyzer, CostCalculator } = require('./advanced-ai-analyzer');

const app = express();
const PORT = process.env.PORT || 3000;
const analyzer = new AdvancedTweetAnalyzer();

// Maliyet hesaplamasını başlangıçta göster
if (process.env.SHOW_COST_ESTIMATE) {
  CostCalculator.printCostEstimate(1000);
}

app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/twitter_collector';

mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const tweetSchema = new mongoose.Schema({
  tweet_id: { type: String, required: true },
  username: String,
  display_name: String,
  tweet_text: String,
  tweet_time: String,
  like_count: Number,
  reply_count: Number,
  retweet_count: Number,
  view_count: Number,
  tweet_url: String,
  device_id: { type: String, required: true },
  created_at: { type: Date, default: Date.now },
  date_key: { type: String }
});

tweetSchema.index({ tweet_id: 1, device_id: 1, date_key: 1 }, { unique: true });

const Tweet = mongoose.model('Tweet', tweetSchema);

app.post('/api/tweets', async (req, res) => {
  try {
    const { tweets } = req.body;
    const results = [];
    const today = new Date().toISOString().split('T')[0];

    for (const tweet of tweets) {
      const tweetData = {
        ...tweet,
        date_key: today
      };

      try {
        const existingTweet = await Tweet.findOne({
          tweet_id: tweet.tweet_id,
          device_id: tweet.device_id,
          date_key: today
        });

        if (!existingTweet) {
          const newTweet = new Tweet(tweetData);
          await newTweet.save();
          results.push({ status: 'saved', tweet_id: tweet.tweet_id });
        } else {
          results.push({ status: 'duplicate', tweet_id: tweet.tweet_id });
        }
      } catch (error) {
        console.error('Error saving tweet:', error);
        results.push({ status: 'error', tweet_id: tweet.tweet_id, error: error.message });
      }
    }

    res.json({ success: true, results });
  } catch (error) {
    console.error('Error processing tweets:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/tweets', async (req, res) => {
  try {
    const { device_id, date, limit = 100 } = req.query;
    const query = {};
    
    if (device_id) query.device_id = device_id;
    if (date) query.date_key = date;
    
    const tweets = await Tweet.find(query)
      .sort({ created_at: -1 })
      .limit(parseInt(limit));
    
    res.json({ success: true, tweets });
  } catch (error) {
    console.error('Error fetching tweets:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const totalTweets = await Tweet.countDocuments();
    const uniqueTweets = await Tweet.distinct('tweet_id').length;
    const devices = await Tweet.distinct('device_id');
    
    res.json({
      success: true,
      stats: {
        total_tweets: totalTweets,
        unique_tweets: uniqueTweets,
        device_count: devices.length
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/analyze', async (req, res) => {
  try {
    const { tweet_text, username } = req.body;
    
    if (!tweet_text) {
      return res.status(400).json({ success: false, error: 'Tweet text is required' });
    }
    
    const analysis = await analyzer.analyzeTweet(tweet_text, username);
    const categoryInfo = analyzer.getCategoryInfo(analysis.category);
    
    res.json({
      success: true,
      analysis: {
        ...analysis,
        ...categoryInfo
      }
    });
  } catch (error) {
    console.error('Error analyzing tweet:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/analyze-batch', async (req, res) => {
  try {
    const { tweets } = req.body;
    
    if (!tweets || !Array.isArray(tweets)) {
      return res.status(400).json({ success: false, error: 'Tweets array is required' });
    }
    
    const results = await Promise.all(
      tweets.map(async (tweet) => {
        const analysis = await analyzer.analyzeTweet(tweet.tweet_text, tweet.username);
        const categoryInfo = analyzer.getCategoryInfo(analysis.category);
        return {
          tweet_id: tweet.tweet_id,
          ...analysis,
          ...categoryInfo
        };
      })
    );
    
    res.json({
      success: true,
      analyses: results
    });
  } catch (error) {
    console.error('Error analyzing batch:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

mongoose.connection.on('connected', () => {
  console.log('Connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});