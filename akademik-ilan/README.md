# Akademik İlan Takip

Resmî Gazete'de çıkan üniversite ilanlarını yarım saatte bir tarar. Mezun olduğun bölüme ve öğrenim durumuna uyan **araştırma görevlisi** ve **öğretim görevlisi** kadrolarını seçip şartlarıyla birlikte Telegram'a gönderir.

İlanların çoğu taranmış görüntüdür, metni aranamaz. Akış bu sayfaları görsele çevirip yapay zekâya okutur.

```
🟢 Atatürk Üniversitesi

▪️ 1 Araştırma Görevlisi
   Fen Fak. · Veri Bilimi ve Analitiği
   📋 Bilgisayar Mühendisliği (ve 4 bölüm daha) bölümlerinden birinden lisans
      mezunu olmak ve aynı alanlardan birinde tezli yüksek lisans yapıyor olmak
   📊 ALES SAY 70 · Dil 50

📍 Erzurum
📮 Şahsen veya posta başvuru
⏳ Son başvuru 14 Ocak 2027
📝 Giriş sınavı 29 Ocak 2027

🔗 İlan (Resmî Gazete) · Başvuru adresi
```

| İşaret | Anlamı |
|---|---|
| 🟢 | Profiline uyan kadro var |
| 🟡 | Şart okunamadı ya da yoruma açık, ilana kendin bak |
| 🔵 | Şu an okuduğun programı bitirince uyacak (varsayılan olarak kapalı) |
| ⏰ | Gönderilmiş bir ilanın son günü yaklaşıyor |
| 🗓 | Pazartesi sabahı, başvurusu süren ilanların listesi |
| ⚠️ | Bir kaynak üç turdur okunamıyor |

> **Resmî ilan esastır.** Şartları yapay zekâ okur ve yanılabilir. Başvurmadan önce ilanın kendisini oku.

## Kurulum

Gerekenler: n8n 2.x (2.50.24 ile denendi), Postgres, bir Telegram botu ve [Ollama Cloud](https://ollama.com) anahtarı.

1. n8n'de **⋯ → Import from URL** ile şu adresi içe aktar:
   ```
   https://raw.githubusercontent.com/cagatayuresin/n8n-workflows/main/akademik-ilan/akademik-ilan-takip.json
   ```
2. Kimlik bilgilerini seç:

   | Tür | Düğümler | Değer |
   |---|---|---|
   | Postgres | veritabanına yazan 8 düğüm | Tabloları akış kendisi kurar |
   | Header Auth | Yapay Zekâ | Ad: `Authorization`, değer: `Bearer <Ollama anahtarın>` |
   | Telegram | Telegram'a Gönder, Hatırlatmayı Gönder, Uyarıyı Gönder | Bot anahtarın |

3. **Ayarlar** düğümünde `telegramChatId` değerini ve [aday profilini](#aday-profili) yaz. Bot o sohbette mesaj yazabilmeli.
4. **Elle Çalıştır** ile dene, sonra akışı aç.

İlk tur son 16 günün gazetelerini sıraya alır. Her turda 25 ilan incelendiği için birikmiş ilanların bitmesi, yoğun dönemde birkaç saat sürer. Beklemek istemezsen **Elle Çalıştır**'a art arda basabilirsin.

## Aday profili

Hepsi **Ayarlar** düğümündedir. Hazır gelen örnek, bilgisayar mühendisliğinden mezun ve aynı alanda yüksek lisansının tez aşamasında olan biridir.

| Ayar | Örnek | Açıklama |
|---|---|---|
| `lisans` | `['Bilgisayar Mühendisliği']` | Mezun olduğun bölümler |
| `yuksekLisans` | `{ durum: 'ogrenci', alan: 'Bilgisayar Mühendisliği', tezAsamasinda: true }` | `durum`: `yok`, `ogrenci` ya da `mezun` |
| `doktora` | `{ durum: 'yok', alan: '', tezAsamasinda: false }` | Aynı biçimde |
| `unvanlar` | `['Araştırma Görevlisi', 'Öğretim Görevlisi']` | `Doktor Öğretim Üyesi`, `Doçent` ve `Profesör` de eklenebilir |
| `puanlar` | `{ ales: 78, dil: 65 }` | Yazarsan kadronun puanı ✅ ya da ⚠️ ile işaretlenir. İlan elenmez |
| `iller` | `['Ankara', 'İzmir']` | Boşsa bütün iller |
| `alanKelimeleri` | `['bilgisayar', 'yazılım', …]` | **Başka bölüm için bunu da değiştir.** Metni okunabilen bir ilanda bu kelimelerin hiçbiri yoksa yapay zekâya sorulmaz |

Örneğin makine mühendisliğinden mezun, lisansüstü eğitimi olmayan biri için:

```js
lisans: ['Makine Mühendisliği'],
yuksekLisans: { durum: 'yok', alan: '', tezAsamasinda: false },
alanKelimeleri: ['makine', 'mekanik', 'imalat', 'mühendislik alanında', 'herhangi bir lisans'],
```

### Öteki ayarlar

| Ayar | Varsayılan | Açıklama |
|---|---|---|
| `belirsizleriGonder` | `true` | 🟡 ilanlar gelsin mi |
| `mezunOluncaUygunlariGonder` | `false` | 🔵 kadrolar gelsin mi |
| `hatirlatmaGun` | 2 | Son güne kaç gün kala hatırlatılsın (0: kapalı) |
| `haftalikOzet` | `true` | 🗓 listesi gelsin mi |
| `ilkTurdaAcikIlanlariIncele` | `true` | `false` ise ilk turdaki ilanlar sessizce kaydedilir |
| `elleCalistirinca` | `'normal'` | `'sifirla'` için aşağıya bak |
| `model`, `yedekModel` | `gemma4:31b`, `mimo-v2.6-flash` | Görsel okuyabilen Ollama Cloud modelleri. Yedek, ilk deneme başarısız olunca kullanılır |
| `turBasinaIlan` | 25 | Bir turda incelenecek en çok ilan. Sunucunun belleği azsa düşür |
| `epostaGonderen`, `epostaAlan` | | Mesajları e-postayla da almak için doldur, **E-posta Gönder** düğümünü etkinleştir ve SMTP hesabını seç |

### Sıfırdan denemek

`elleCalistirinca` değerini `'sifirla'` yapıp **Elle Çalıştır**'a bas. Akışın bütün kayıtları silinir ve açık ilanlar yeniden gelir. Zamanlanmış turlar bu ayara bakmaz, yani açık unutulsa da kayıt silinmez. Yine de denemen bitince `'normal'` yap; yoksa elle her çalıştırdığında baştan başlar.

## Nasıl çalışır

```mermaid
flowchart LR
  A[Resmî Gazete<br>memurlar.net] --> B[(Postgres<br>kuyruk)]
  B --> C[İlan PDF'i:<br>metin ya da sayfa görseli]
  C --> D[Yapay zekâ:<br>şartı aynen aktarır]
  D --> E[Kod: düzey, alan ve<br>tez aşaması uygun mu]
  E --> F[Telegram]
  F -- gönderildi --> B
```

- **Kararı yapay zekâ vermez.** Model alanının geçtiği satırları aynen kopyalar, öğrenim durumunu bilmez. "Yapıyor olmak" mı "yapmış olmak" mı istendiğine, alanın uyup uymadığına ve "tez aşamasına geçmemiş olmak" gibi engellere kod bakar.
- **memurlar.net yedektir.** Aynı ilan gazetede varsa yalnız resmî olan incelenir.
- **İlan kaybolmaz.** Ollama veya Telegram hata verirse ilan sonraki turda yeniden denenir. Üç denemede de okunamayan ilan 🟡 ile bağlantı olarak gelir.
- **Öğretim görevlisi kadroları** çoğunlukla tezli yüksek lisans mezuniyeti ister, ama bu bazen yalnız genel şartlarda yazar. Mezun değilsen ve satırda yazmıyorsa kadro 🟡 gelir.

ilan.gov.tr kullanılmaz: sitenin arama servisi dışarıdan gelen isteklere kapalıdır (403).

### Ne kadar doğru

Akış, 20 Aralık 2026 – 2 Ocak 2027 arasında gazetede çıkan 215 üniversite ilanıyla geliştirildi. Bunların 134'ü taranmış görüntüydü.

- Sayfalar bütün hâlde okutulunca `gemma4:31b` ve `mimo-v2.6-flash` uygun ilanların bir kısmını kaçırdı, ama kaçırdıkları ilanlar farklıydı.
- En zorlu 12 ilanda sayfalar tablo çizgilerinden kısa dilimlere bölündü. `gemma4:31b` daha önce kaçırdığı uygun kadroların hepsini buldu.
- Aynı ilanlar hem geliştirmede hem ölçümde kullanıldı, sonuçlar da tam bir elle etiketlemeye dayanmıyor. Yani bunlar bir doğruluk oranı değildir.

Faks biçiminde (CCITT) taranmış sayfalar çözülemez. Böyle sayfası olan ilan atlanmaz, mesajda belirtilir.

## İşe yarar sorgular

Son kararlar ve nedenleri:

```sql
SELECT yayin, title, durum, neden FROM akademik_ilanlar
WHERE deneme > 0 ORDER BY yayin DESC LIMIT 50;
```

Yapay zekânın bir ilanda okuduğu kadrolar:

```sql
SELECT k->>'unvan' unvan, k->>'bolum' bolum, k->>'ogrenim' istenen, k->>'durum' karar, k->>'sart' sart
FROM akademik_ilanlar, jsonb_array_elements(analiz->'kadrolar') k WHERE title ILIKE '%Giresun%';
```

Bir ilanı yeniden inceletme:

```sql
UPDATE akademik_ilanlar SET durum = 'bekliyor', deneme = 0, mesaj = NULL, kilit_at = NULL
WHERE url LIKE '%20261231-4-17.pdf';
```

`durum` değerleri: `bekliyor`, `gonderildi`, `elendi` (uygun değil), `tekrar` (gazetedeki ilanla aynı), `ilk_kayit` (ilk turda sessiz kaydedildi).

## Sorun giderme

| Belirti | Neden ve çözüm |
|---|---|
| Hiç mesaj gelmiyor | Uygun ilan olmayabilir. İlk sorguyla kararlara bak |
| "telegramChatId değerini … değiştir" hatası | Ayarlar düğümünde sohbet kimliği yazılmamış |
| Bütün ilanlar 🟡 geliyor | `neden` sütununa bak; çoğunlukla Ollama anahtarı veya model adı hatalıdır |
| `neden`: "too many concurrent requests" | Ollama planının eşzamanlı istek sınırı. **Yapay Zekâ** düğümünde *Batching → Items per Batch* değerini 1 yap |
| `neden`: "Telegram gönderilemedi" | Bot sohbette değil ya da sohbet kimliği yanlış. Düzelince bekleyenler kendiliğinden gider |
| ⚠️ Okunamayan kaynak | Site erişimi engelliyor ya da sayfa yapısı değişmiş. Bu repodaki güncel sürümü dene |

## Testler

Birim testleri kodu akış dosyasının içinden okuyup çalıştırır. Uçtan uca test gerçek n8n ve Postgres'i sahte sitelere karşı yürütür, dışarıya istek göndermez.

```sh
node --test "akademik-ilan/tests/*.test.mjs"
docker compose -f akademik-ilan/docker-compose.test.yml up --abort-on-container-exit --exit-code-from n8n
docker compose -f akademik-ilan/docker-compose.test.yml down -v
```

[Günlük kaynak kontrolü](../.github/workflows/kaynak-kontrol.yml) canlı siteleri aynı kodla okur ve sayfa yapısı değişmişse issue açar.
