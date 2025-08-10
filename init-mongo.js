db = db.getSiblingDB('twitter_collector');

db.createUser({
  user: 'twitteruser',
  pwd: 'twitterpass',
  roles: [
    {
      role: 'readWrite',
      db: 'twitter_collector'
    }
  ]
});

db.createCollection('tweets');

db.tweets.createIndex({ tweet_id: 1, device_id: 1, date_key: 1 }, { unique: true });
db.tweets.createIndex({ device_id: 1 });
db.tweets.createIndex({ created_at: -1 });
db.tweets.createIndex({ date_key: 1 });

print('MongoDB initialization completed');