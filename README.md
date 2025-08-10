# Twitter Data Collector Chrome Extension

Twitter'da gezinirken gördüğünüz tweetleri otomatik olarak toplayan ve veritabanına kaydeden Chrome extension'ı.

## Özellikler

- Tweet verilerini otomatik toplama (kullanıcı adı, tweet metni, beğeni, yorum, retweet, görüntüleme sayıları)
- Her Chrome instance için benzersiz device_id
- Günlük duplicate kontrolü (aynı device aynı tweeti günde 1 kez kaydeder)
- MongoDB veritabanı desteği
- CSV export özelliği
- Gerçek zamanlı istatistikler

## Kurulum

### 1. Backend Kurulumu (Docker ile)

```bash
cd chrometwitterextension

# Docker container'ları başlatın
docker-compose up -d

# Logları görmek için
docker-compose logs -f

# Durdurmak için
docker-compose down

# Verileri temizlemek için
docker-compose down -v
```

### 2. Extension Kurulumu

1. Chrome'da `chrome://extensions/` adresine gidin
2. "Developer mode" açın
3. "Load unpacked" tıklayın
4. Bu proje klasörünü seçin

## Dosya Yapısı

- `manifest.json` - Extension konfigürasyonu
- `content.js` - Tweet verilerini toplayan script
- `background.js` - API iletişimi ve device_id yönetimi
- `popup.html/js` - Extension popup arayüzü
- `server.js` - Express backend server
- `package.json` - Node.js dependencies

## API Endpoints

- `POST /api/tweets` - Tweet verilerini kaydet
- `GET /api/tweets` - Tweetleri listele
- `GET /api/stats` - İstatistikleri getir

## Veritabanı Şeması

```javascript
{
  tweet_id: String,
  username: String,
  display_name: String,
  tweet_text: String,
  tweet_time: String,
  like_count: Number,
  reply_count: Number,
  retweet_count: Number,
  view_count: Number,
  tweet_url: String,
  device_id: String,
  created_at: Date,
  date_key: String
}
```

## Kullanım

1. Extension yüklendikten sonra Twitter'a (x.com) gidin
2. Normal şekilde gezinin, extension otomatik olarak tweetleri toplayacak
3. Extension popup'ından istatistikleri görüntüleyin
4. "Export Today's Data" ile günlük verileri CSV olarak indirin