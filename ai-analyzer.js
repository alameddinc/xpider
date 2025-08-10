const { OpenAI } = require('openai');

class TweetAnalyzer {
  constructor(apiKey) {
    if (apiKey) {
      this.openai = new OpenAI({
        apiKey: apiKey
      });
      this.useOpenAI = true;
    } else {
      this.useOpenAI = false;
    }
  }

  async analyzeTweet(tweetText, username) {
    if (!tweetText) return null;

    if (this.useOpenAI) {
      return await this.analyzeWithOpenAI(tweetText, username);
    } else {
      return this.analyzeWithLocalRules(tweetText);
    }
  }

  async analyzeWithOpenAI(tweetText, username) {
    try {
      const prompt = `Analyze this tweet and categorize it. Return ONLY ONE of these categories: aggressive, funny, troll, informative, positive, negative, neutral.

Tweet: "${tweetText}"

Category:`;

      const response = await this.openai.chat.completions.create({
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: "You are a tweet analyzer. Respond with only one word category." },
          { role: "user", content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 10
      });

      const category = response.choices[0].message.content.toLowerCase().trim();
      
      return {
        category: this.validateCategory(category),
        confidence: 0.85,
        method: 'openai'
      };
    } catch (error) {
      console.error('OpenAI analysis failed:', error);
      return this.analyzeWithLocalRules(tweetText);
    }
  }

  analyzeWithLocalRules(tweetText) {
    const text = tweetText.toLowerCase();
    
    const patterns = {
      aggressive: {
        keywords: ['hate', 'kill', 'destroy', 'attack', 'fight', 'war', 'enemy', 'stupid', 'idiot', 'moron'],
        emojis: ['😡', '🤬', '👿', '💢', '🗯️'],
        score: 0
      },
      funny: {
        keywords: ['lol', 'lmao', 'haha', 'joke', 'funny', 'hilarious', 'comedy', 'meme', 'rofl'],
        emojis: ['😂', '🤣', '😄', '😆', '🤪', '😜', '😝'],
        score: 0
      },
      troll: {
        keywords: ['bait', 'troll', 'trigger', 'sarcasm', '/s', 'kappa', 'gottem', 'ratio'],
        emojis: ['🎣', '🤡', '🃏', '😏'],
        score: 0
      },
      informative: {
        keywords: ['breaking', 'news', 'update', 'report', 'study', 'research', 'fact', 'data', 'statistics', 'source'],
        emojis: ['📰', '📊', '📈', '📉', '📋', '📌', '🔍'],
        score: 0
      },
      positive: {
        keywords: ['love', 'great', 'awesome', 'amazing', 'wonderful', 'excellent', 'happy', 'joy', 'celebrate', 'congrats'],
        emojis: ['❤️', '😊', '😍', '🥰', '✨', '🎉', '🎊', '👏', '🙏'],
        score: 0
      },
      negative: {
        keywords: ['sad', 'terrible', 'awful', 'bad', 'worse', 'horrible', 'disgusting', 'disappointed', 'fail'],
        emojis: ['😢', '😭', '😔', '😞', '😟', '😩', '💔'],
        score: 0
      }
    };

    for (const [category, data] of Object.entries(patterns)) {
      data.keywords.forEach(keyword => {
        if (text.includes(keyword)) {
          patterns[category].score += 2;
        }
      });
      
      data.emojis.forEach(emoji => {
        if (tweetText.includes(emoji)) {
          patterns[category].score += 3;
        }
      });
    }

    const exclamationCount = (tweetText.match(/!/g) || []).length;
    const capsRatio = (tweetText.match(/[A-Z]/g) || []).length / tweetText.length;
    
    if (exclamationCount > 3 || capsRatio > 0.5) {
      patterns.aggressive.score += 2;
    }
    
    if (text.includes('?') && (text.includes('really') || text.includes('seriously'))) {
      patterns.troll.score += 2;
    }

    let maxScore = 0;
    let detectedCategory = 'neutral';
    
    for (const [category, data] of Object.entries(patterns)) {
      if (data.score > maxScore) {
        maxScore = data.score;
        detectedCategory = category;
      }
    }

    const confidence = maxScore > 0 ? Math.min(maxScore / 10, 0.95) : 0.3;

    return {
      category: detectedCategory,
      confidence: confidence,
      method: 'local'
    };
  }

  validateCategory(category) {
    const validCategories = ['aggressive', 'funny', 'troll', 'informative', 'positive', 'negative', 'neutral'];
    return validCategories.includes(category) ? category : 'neutral';
  }

  getCategoryInfo(category) {
    const categoryInfo = {
      aggressive: {
        label: '⚔️ Aggressive',
        color: '#DC2626',
        bgColor: '#FEE2E2'
      },
      funny: {
        label: '😄 Funny',
        color: '#EA580C',
        bgColor: '#FED7AA'
      },
      troll: {
        label: '🎣 Troll',
        color: '#7C3AED',
        bgColor: '#EDE9FE'
      },
      informative: {
        label: '📰 Informative',
        color: '#0891B2',
        bgColor: '#CFFAFE'
      },
      positive: {
        label: '✨ Positive',
        color: '#16A34A',
        bgColor: '#DCFCE7'
      },
      negative: {
        label: '😔 Negative',
        color: '#B91C1C',
        bgColor: '#FEE2E2'
      },
      neutral: {
        label: '😐 Neutral',
        color: '#6B7280',
        bgColor: '#F3F4F6'
      }
    };

    return categoryInfo[category] || categoryInfo.neutral;
  }
}

module.exports = TweetAnalyzer;