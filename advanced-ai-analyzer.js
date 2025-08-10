const natural = require('natural');

class AdvancedTweetAnalyzer {
  constructor() {
    this.tokenizer = new natural.WordTokenizer();
    this.sentimentAnalyzer = new natural.SentimentAnalyzer('English', natural.PorterStemmer, 'afinn');
    
    // Gelişmiş pattern veritabanı
    this.patterns = {
      aggressive: {
        strongWords: ['hate', 'kill', 'destroy', 'attack', 'fight', 'war', 'enemy', 'die', 'death', 'murder', 'violence', 'punch', 'kick', 'beat', 'hurt', 'damage', 'crush', 'smash'],
        mediumWords: ['stupid', 'idiot', 'moron', 'dumb', 'fool', 'loser', 'pathetic', 'disgusting', 'terrible', 'awful', 'worst', 'trash', 'garbage'],
        weakWords: ['angry', 'mad', 'upset', 'annoyed', 'frustrated', 'irritated'],
        emojis: ['😡', '🤬', '👿', '💢', '🗯️', '👊', '🔪', '💀', '☠️', '⚔️', '🔫', '💣', '🩸'],
        patterns: [/!{3,}/, /[A-Z]{5,}/, /f[*u]ck/i, /sh[*i]t/i, /b[*i]tch/i],
        multiplier: 2.5
      },
      
      funny: {
        strongWords: ['lol', 'lmao', 'rofl', 'hilarious', 'hahaha', 'comedy', 'joke', 'meme', 'funny', 'laughing', 'humor'],
        mediumWords: ['haha', 'hehe', 'lmfao', 'dying', 'dead', 'crying', 'tears', 'giggle'],
        weakWords: ['fun', 'amusing', 'witty', 'clever', 'silly'],
        emojis: ['😂', '🤣', '😄', '😆', '🤪', '😜', '😝', '🤡', '😹', '😸', '💀', '⚰️'],
        patterns: [/ha{3,}/i, /he{3,}/i, /lol+/i, /😂{2,}/, /🤣{2,}/],
        multiplier: 2.0
      },
      
      troll: {
        strongWords: ['bait', 'troll', 'trigger', 'ratio', 'cope', 'seethe', 'mald', 'gottem', 'rekt', 'pwned', 'noob', 'ez', 'git gud'],
        mediumWords: ['sarcasm', '/s', 'kappa', 'obviously', 'surely', 'totally', 'definitely', 'absolutely'],
        weakWords: ['maybe', 'perhaps', 'possibly', 'probably'],
        emojis: ['🎣', '🤡', '🃏', '😏', '😈', '👺', '🧌', '💩', '🙃'],
        patterns: [/\?{3,}/, /\.{3,}/, /👁️.*👄.*👁️/, /based/i, /cringe/i],
        multiplier: 2.2
      },
      
      informative: {
        strongWords: ['breaking', 'news', 'announcement', 'report', 'study', 'research', 'data', 'statistics', 'analysis', 'investigation', 'discovery', 'revealed', 'confirmed', 'official'],
        mediumWords: ['update', 'information', 'fact', 'source', 'according', 'reported', 'stated', 'published', 'released'],
        weakWords: ['seems', 'appears', 'might', 'could', 'possibly'],
        emojis: ['📰', '📊', '📈', '📉', '📋', '📌', '🔍', '📢', '⚠️', '❗', '‼️', '📺', '🎯'],
        patterns: [/https?:\/\/\S+/, /\d{1,3}%/, /\$\d+/, /\d{4}/, /@\w+/],
        multiplier: 1.8
      },
      
      positive: {
        strongWords: ['amazing', 'wonderful', 'excellent', 'fantastic', 'incredible', 'awesome', 'perfect', 'brilliant', 'outstanding', 'love', 'adore', 'blessed', 'grateful'],
        mediumWords: ['great', 'good', 'nice', 'happy', 'joy', 'excited', 'glad', 'pleased', 'delighted', 'proud'],
        weakWords: ['okay', 'fine', 'decent', 'alright', 'cool'],
        emojis: ['❤️', '😊', '😍', '🥰', '✨', '🎉', '🎊', '👏', '🙏', '💖', '💕', '💗', '🌟', '🌈', '🦄', '🎁', '🏆'],
        patterns: [/!+/, /❤️{2,}/, /😍{2,}/, /congratulations/i, /thank/i],
        multiplier: 1.9
      },
      
      negative: {
        strongWords: ['terrible', 'horrible', 'awful', 'disaster', 'catastrophe', 'nightmare', 'worst', 'fail', 'failed', 'ruined', 'destroyed', 'devastating'],
        mediumWords: ['sad', 'bad', 'disappointed', 'unfortunate', 'sorry', 'regret', 'miss', 'lost', 'broken'],
        weakWords: ['not good', 'not great', 'could be better', 'meh', 'whatever'],
        emojis: ['😢', '😭', '😔', '😞', '😟', '😩', '💔', '😰', '😨', '😱', '🥺', '😿'],
        patterns: [/😭{2,}/, /💔{2,}/, /why/i, /unfair/i, /unfortunately/i],
        multiplier: 1.9
      }
    };
    
    // Türkçe destek
    this.turkishPatterns = {
      aggressive: ['nefret', 'ölüm', 'kavga', 'savaş', 'düşman', 'aptal', 'gerizekalı', 'salak', 'mal'],
      funny: ['ahahah', 'sjsj', 'puhaha', 'komik', 'mizah', 'espri'],
      troll: ['alınma', 'şaka', 'dalga', 'taşak', 'koydum', 'ağla'],
      positive: ['süper', 'harika', 'mükemmel', 'seviyorum', 'bayıldım', 'muhteşem'],
      negative: ['berbat', 'rezalet', 'felaket', 'kötü', 'üzgün', 'mutsuz']
    };
    
    this.cache = new Map();
    this.batchQueue = [];
    this.processing = false;
  }

  analyzeTweet(text, username = '') {
    // Cache kontrolü
    const cacheKey = `${text.substring(0, 100)}_${username}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const analysis = this.performAnalysis(text, username);
    this.cache.set(cacheKey, analysis);
    
    // Cache boyut kontrolü
    if (this.cache.size > 5000) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    
    return analysis;
  }

  performAnalysis(text, username) {
    const scores = {
      aggressive: 0,
      funny: 0,
      troll: 0,
      informative: 0,
      positive: 0,
      negative: 0
    };
    
    const textLower = text.toLowerCase();
    const tokens = this.tokenizer.tokenize(textLower);
    
    // Sentiment base score
    const sentimentScore = this.sentimentAnalyzer.getSentiment(tokens);
    
    // Pattern matching
    for (const [category, data] of Object.entries(this.patterns)) {
      let categoryScore = 0;
      
      // Strong words (3 puan)
      data.strongWords.forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        const matches = (text.match(regex) || []).length;
        categoryScore += matches * 3;
      });
      
      // Medium words (2 puan)
      data.mediumWords.forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        const matches = (text.match(regex) || []).length;
        categoryScore += matches * 2;
      });
      
      // Weak words (1 puan)
      data.weakWords.forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'gi');
        const matches = (text.match(regex) || []).length;
        categoryScore += matches * 1;
      });
      
      // Emoji matching (2.5 puan)
      data.emojis.forEach(emoji => {
        const count = (text.match(new RegExp(emoji, 'g')) || []).length;
        categoryScore += count * 2.5;
      });
      
      // Pattern matching (2 puan)
      data.patterns.forEach(pattern => {
        if (pattern.test(text)) {
          categoryScore += 2;
        }
      });
      
      // Türkçe kelime desteği
      if (this.turkishPatterns[category]) {
        this.turkishPatterns[category].forEach(word => {
          if (textLower.includes(word)) {
            categoryScore += 2.5;
          }
        });
      }
      
      scores[category] = categoryScore * data.multiplier;
    }
    
    // Özel durumlar
    this.applySpecialRules(text, scores);
    
    // Sentiment score entegrasyonu
    if (sentimentScore > 2) {
      scores.positive *= 1.5;
    } else if (sentimentScore < -2) {
      scores.negative *= 1.5;
      scores.aggressive *= 1.2;
    }
    
    // En yüksek skoru bul
    let maxScore = 0;
    let detectedCategory = 'neutral';
    
    for (const [category, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        detectedCategory = category;
      }
    }
    
    // Confidence hesaplama
    const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
    const confidence = maxScore > 0 
      ? Math.min(0.95, (maxScore / (totalScore || 1)) + (maxScore / 20))
      : 0.3;
    
    // Minimum eşik kontrolü
    if (maxScore < 3) {
      detectedCategory = 'neutral';
    }
    
    return {
      category: detectedCategory,
      confidence: confidence,
      scores: scores,
      method: 'advanced-local'
    };
  }

  applySpecialRules(text, scores) {
    // CAPS LOCK kontrolü
    const capsRatio = (text.match(/[A-Z]/g) || []).length / text.length;
    if (capsRatio > 0.6) {
      scores.aggressive *= 1.3;
      scores.troll *= 1.1;
    }
    
    // Ünlem işareti yoğunluğu
    const exclamationCount = (text.match(/!/g) || []).length;
    if (exclamationCount > 5) {
      scores.aggressive *= 1.2;
    } else if (exclamationCount > 2) {
      scores.positive *= 1.1;
    }
    
    // Soru işareti yoğunluğu
    const questionCount = (text.match(/\?/g) || []).length;
    if (questionCount > 3) {
      scores.troll *= 1.2;
    }
    
    // Link varlığı
    if (/https?:\/\/\S+/.test(text)) {
      scores.informative *= 1.3;
    }
    
    // Mention sayısı
    const mentionCount = (text.match(/@\w+/g) || []).length;
    if (mentionCount > 3) {
      scores.troll *= 1.1;
      scores.aggressive *= 1.1;
    }
    
    // Hashtag analizi
    const hashtagCount = (text.match(/#\w+/g) || []).length;
    if (hashtagCount > 3) {
      scores.informative *= 1.1;
    }
    
    // Tekrarlanan karakter kontrolü
    if (/(.)\1{4,}/.test(text)) {
      scores.troll *= 1.1;
      scores.funny *= 1.1;
    }
    
    // Tweet uzunluğu
    if (text.length > 200) {
      scores.informative *= 1.2;
    } else if (text.length < 20) {
      scores.troll *= 1.1;
    }
  }

  async analyzeBatch(tweets) {
    return Promise.all(tweets.map(tweet => 
      this.analyzeTweet(tweet.text, tweet.username)
    ));
  }

  getCategoryInfo(category) {
    const categoryInfo = {
      aggressive: {
        label: '⚔️ Saldırgan',
        color: '#DC2626',
        bgColor: '#FEE2E2'
      },
      funny: {
        label: '😄 Komik',
        color: '#EA580C',
        bgColor: '#FED7AA'
      },
      troll: {
        label: '🎣 Troll',
        color: '#7C3AED',
        bgColor: '#EDE9FE'
      },
      informative: {
        label: '📰 Bilgilendirici',
        color: '#0891B2',
        bgColor: '#CFFAFE'
      },
      positive: {
        label: '✨ Pozitif',
        color: '#16A34A',
        bgColor: '#DCFCE7'
      },
      negative: {
        label: '😔 Negatif',
        color: '#B91C1C',
        bgColor: '#FEE2E2'
      },
      neutral: {
        label: '😐 Nötr',
        color: '#6B7280',
        bgColor: '#F3F4F6'
      }
    };

    return categoryInfo[category] || categoryInfo.neutral;
  }
}

// OpenAI maliyet hesaplama
class CostCalculator {
  static calculateOpenAICost(tweetCount, modelType = 'gpt-3.5-turbo') {
    const costs = {
      'gpt-3.5-turbo': {
        input: 0.0005,  // $0.0005 per 1K tokens
        output: 0.0015  // $0.0015 per 1K tokens
      },
      'gpt-4': {
        input: 0.03,    // $0.03 per 1K tokens
        output: 0.06    // $0.06 per 1K tokens
      }
    };
    
    // Ortalama tweet analizi: ~150 input token + ~10 output token
    const avgInputTokens = 150;
    const avgOutputTokens = 10;
    
    const model = costs[modelType];
    const inputCost = (tweetCount * avgInputTokens / 1000) * model.input;
    const outputCost = (tweetCount * avgOutputTokens / 1000) * model.output;
    const totalCost = inputCost + outputCost;
    
    return {
      daily: {
        tweets: tweetCount,
        cost: totalCost,
        costTL: totalCost * 32 // 1 USD = 32 TL
      },
      monthly: {
        tweets: tweetCount * 30,
        cost: totalCost * 30,
        costTL: totalCost * 30 * 32
      },
      yearly: {
        tweets: tweetCount * 365,
        cost: totalCost * 365,
        costTL: totalCost * 365 * 32
      }
    };
  }
  
  static printCostEstimate(dailyTweets = 1000) {
    console.log('\n=== OpenAI Maliyet Hesaplaması ===\n');
    
    ['gpt-3.5-turbo', 'gpt-4'].forEach(model => {
      const cost = this.calculateOpenAICost(dailyTweets, model);
      console.log(`Model: ${model}`);
      console.log(`Günlük (${dailyTweets} tweet): $${cost.daily.cost.toFixed(2)} (${cost.daily.costTL.toFixed(2)} TL)`);
      console.log(`Aylık: $${cost.monthly.cost.toFixed(2)} (${cost.monthly.costTL.toFixed(2)} TL)`);
      console.log(`Yıllık: $${cost.yearly.cost.toFixed(2)} (${cost.yearly.costTL.toFixed(2)} TL)`);
      console.log('---');
    });
  }
}

module.exports = { AdvancedTweetAnalyzer, CostCalculator };