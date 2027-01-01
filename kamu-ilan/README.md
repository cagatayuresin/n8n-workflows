# Kamu İlan Takip (Lisans)

Kamu personel ilanlarını yarım saatte bir tarar. Bilgisayar mühendisliği ve bilişim mezunlarının KPSS lisans puanıyla (P1, P2, P3) başvurabileceği kadroları seçip şartlarıyla birlikte Telegram'a gönderir.

```
🟢 Türk Patent ve Marka Kurumu
11 Sınai Mülkiyet Uzman Yardımcısı · Kadrolu memur

🎓 Bilgisayar, Yazılım, Bilişim Sistemleri, Yapay Zekâ ve Veri Müh.
📊 KPSS P1, en az 70
🎂 01.01.1992 ve sonrası doğumlu
🌐 YDS İngilizce en az C düzeyi
📝 Sözlü sınav
⏳ 31 Aralık 2026 – 30 Ocak 2027

🔗 İlan
```

| İşaret | Anlamı |
|---|---|
| 🟢 | Uygun kadro var |
| 🟡 | Bölüm şartı okunamadı ya da kesinleşmedi, ilana kendin bak |
| ⚠️ | Bir kaynak üç turdur okunamıyor |

> **Resmî ilan esastır.** Özetleri yapay zekâ çıkarır ve yanılabilir. Başvurmadan önce ilanın kendisini oku.

## Kaynaklar

- **memurlar.net**: son ilanlar ve KPSS-A, KPSS-B, 4/B, mahalli, genel, kalkınma ajansı sayfaları
- **Kariyer Kapısı**: RSS ve ilan ayrıntısı
- **SBB Kamu İlan**: liste ve ilan PDF'i
- **ÖSYM**: KPSS tercih duyuruları ve lisans kadro tablosu

## Nasıl çalışır

```mermaid
flowchart LR
  A[Kaynakları oku] --> B[Başlıktan kesin<br>alakasızları ele]
  B --> C[(Postgres<br>kuyruk)]
  C --> D[İlan metni, PDF ve<br>kadro tablosu görselleri]
  D --> E[Yapay zekâ:<br>uygun kadrolar ve şartlar]
  E --> F[Doğrula, tekrarı ele]
  F --> G[Telegram]
  G -- gönderildi --> C
```

- İlan ancak Telegram kabul ettikten sonra "gönderildi" sayılır. Ollama veya Telegram hata verirse ilan kaybolmaz, sonraki turda yeniden denenir. Üç denemede de okunamayan ilan 🟡 ile ham bağlantı olarak gider.
- Yapay zekânın yazdığı taban puan ve tarih, ilan metninde geçmiyorsa mesaja konmaz. Kadro tablosu görselse bu denetim yapılamaz.
- Aynı ilan birkaç kaynakta çıkarsa kurum, son gün ve kadrolara bakılarak bir kez gönderilir. Emin olunamazsa gönderilir; iki kez görmek hiç görmemekten iyidir.
- ÖSYM tablosunda yapay zekâ kullanılmaz, nitelik kodları doğrudan sayılır.

## Kurulum

Gerekenler: n8n 2.x (2.50.24 ile denendi), Postgres, bir Telegram botu ve [Ollama Cloud](https://ollama.com) anahtarı.

1. n8n'de **⋯ → Import from URL** ile şu adresi içe aktar:
   ```
   https://raw.githubusercontent.com/cagatayuresin/n8n-workflows/main/kamu-ilan/kamu-ilan-takip-lisans.json
   ```
2. Kimlik bilgilerini seç:

   | Tür | Düğümler | Değer |
   |---|---|---|
   | Postgres | veritabanına yazan 6 düğüm | Tabloları akış kendisi kurar |
   | Header Auth | Yapay Zekâ | Ad: `Authorization`, değer: `Bearer <Ollama anahtarın>` |
   | Telegram | Telegram'a Gönder, Uyarıyı Gönder | Bot anahtarın |

3. **Ayarlar** düğümünde `telegramChatId` değerini kendi sohbet kimliğinle değiştir. Bot o sohbette mesaj yazabilmeli.
4. **Elle Çalıştır** ile dene. İlk tur sitelerdeki mevcut ilanları sessizce kaydeder, yalnız sonradan çıkanlar gönderilir. Şu an açık olanları da görmek istersen ilk turdan önce `ilkTurdaAcikIlanlariIncele` değerini `true` yap.
5. Akışı aç.

**Eski sürümden geçiş:** Aynı veritabanını seç. Tablolar ilk çalışmada yeni yapıya taşınır ve daha önce gönderilen ilanlar yeniden gelmez. İki sürüm aynı tabloları kullandığı için eskisini kapatmadan yenisini açma.

## Ayarlar

Hepsi **Ayarlar** düğümündedir.

| Ayar | Varsayılan | Açıklama |
|---|---|---|
| `telegramChatId` | | Mesajların gideceği sohbet |
| `bolumler` | 4 mühendislik bölümü | Mezun olduğun bölümler. Başka bir bölüm için burayı değiştirmen yeterli |
| `nitelikKodlari` | 4001, 4531, 4533 | ÖSYM tablosunda aranacak kodlar. Kendi bölümünün kodunu tercih kılavuzundan doğrula |
| `puanTurleri` | P1, P2, P3 | Başka puan türü isteyen kadro elenmez, mesajda ⚠️ ile belirtilir |
| `model`, `yedekModel` | `gemma4:31b`, `mimo-v2.6-flash` | Görsel okuyabilen Ollama Cloud modelleri |
| `belirsizleriGonder` | `true` | 🟡 ilanlar gelsin mi |
| `ilkTurdaAcikIlanlariIncele` | `false` | Yeni kaynakta hâlen açık ilanlar da incelensin mi |
| `turBasinaIlan` | 10 | Bir turda incelenecek en çok ilan; kalanlar sonraki tura kalır |

### Model seçimi

17 gerçek ilan elle etiketlenip üç modelle denendi. Altısında uygun kadro vardı, çoğunun kadro tablosu görseldi.

| Model | Uygunluk kararı | Gözlem |
|---|---|---|
| `gemma4:31b` | 17/17 | Kadro sayısı, taban puan, tarih ve bölümler de doğru |
| `mimo-v2.6-flash` | 17/17 | İki ilanda bölümlerden birini, birinde puan türlerini eksik yazdı |
| `glm-5.4` | 16/17 | Uygun olmayan bir ilanı uygun saydı |

Örnek küçük ve her model bu turda bir kez çalıştırıldı; sonuçlar yön gösterir, garanti vermez.

## İşe yarar sorgular

Son kararlar ve nedenleri:

```sql
SELECT first_seen::date, source, title, durum, neden
FROM kamu_ilanlar_aday ORDER BY first_seen DESC LIMIT 50;
```

İlk turda sessizce kaydedilen, başvurusu süren ilanları sıraya alma:

```sql
UPDATE kamu_ilanlar_aday SET durum = 'bekliyor', deneme = 0
WHERE durum = 'ilk_kayit' AND son_basvuru >= current_date;
```

`durum` değerleri: `bekliyor`, `gonderildi`, `elendi` (uygun değil), `tekrar` (başka kaynaktan gönderildi), `ilk_kayit` (ilk turda sessiz kaydedildi).

## Sorun giderme

| Belirti | Neden ve çözüm |
|---|---|
| Hiç mesaj gelmiyor | İlk tur sessizdir. Sonrasında yukarıdaki ilk sorguyla kararlara bak |
| "telegramChatId değerini … değiştir" hatası | Ayarlar düğümünde sohbet kimliği yazılmamış |
| Bütün ilanlar 🟡 geliyor | `neden` sütununa bak; çoğunlukla Ollama anahtarı veya model adı hatalıdır |
| `neden`: "Telegram gönderilemedi" | Bot sohbette değil ya da sohbet kimliği yanlış. Düzelince bekleyenler kendiliğinden gider |
| ⚠️ Okunamayan kaynak | Site erişimi engelliyor ya da sayfa yapısı değişmiş. Bu repodaki güncel sürümü dene |
| SBB bağlantısı listeye gidiyor | SBB ilan adresleri oturuma özeldir, kalıcı bağlantı verilemiyor |

## Testler

Birim testleri kodu akış dosyasının içinden okuyup çalıştırır. Uçtan uca test gerçek n8n ve Postgres'i sahte sitelere karşı yürütür, dışarıya istek göndermez.

```sh
node --test "kamu-ilan/tests/*.test.mjs"
docker compose -f kamu-ilan/docker-compose.test.yml up --abort-on-container-exit --exit-code-from n8n
docker compose -f kamu-ilan/docker-compose.test.yml down -v
```

[Günlük kaynak kontrolü](../.github/workflows/kaynak-kontrol.yml) canlı siteleri aynı kodla okur ve sayfa yapısı değişmişse issue açar.
