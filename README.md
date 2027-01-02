# n8n-workflows

Kendi işlerim için kurduğum [n8n](https://n8n.io) akışları. Her klasör ayrı bir projedir; ne yaptığı ve nasıl kurulduğu kendi README'sinde yazar.

[![CI](https://github.com/cagatayuresin/n8n-workflows/actions/workflows/ci.yml/badge.svg)](https://github.com/cagatayuresin/n8n-workflows/actions/workflows/ci.yml)

## Akışlar

| Proje | Ne yapar | Gerekenler | İçe aktarma adresi |
|---|---|---|---|
| [Kamu İlan Takip (Lisans)](kamu-ilan/) | KPSS lisans puanı olan bilgisayar ve bilişim mezunlarının başvurabileceği kamu ilanlarını bulur, şartlarını özetleyip Telegram'a gönderir | Postgres, Telegram botu, Ollama Cloud | [kamu-ilan-takip-lisans.json](https://raw.githubusercontent.com/cagatayuresin/n8n-workflows/main/kamu-ilan/kamu-ilan-takip-lisans.json) |
| [Akademik İlan Takip](akademik-ilan/) | Resmî Gazete'deki üniversite ilanlarını okur, mezuniyetine ve öğrenim durumuna uyan araştırma ve öğretim görevlisi kadrolarını Telegram'a gönderir | Postgres, Telegram botu, Ollama Cloud | [akademik-ilan-takip.json](https://raw.githubusercontent.com/cagatayuresin/n8n-workflows/main/akademik-ilan/akademik-ilan-takip.json) |

## Bir akışı n8n'e almak

1. Tablodaki içe aktarma adresini kopyala.
2. n8n'de boş bir akış aç, sağ üstteki **⋯** menüsünden **Import from URL**'i seç ve adresi yapıştır.
3. Kırmızı uyarı veren düğümlerde kendi kimlik bilgilerini (credential) seç.
4. Projenin README'sindeki ayarları yap ve akışı aç.

Dosyalarda kimlik bilgisi, sohbet numarası veya anahtar bulunmaz. Akışlar kapalı (`active: false`) gelir.

## Denetimler

Her değişiklikte [CI](.github/workflows/ci.yml) akış dosyalarının yapısını ve kişisel bilgi kalıntısını denetler, birim testlerini çalıştırır, akışları gerçek bir n8n'e içe aktarır ve projelerin uçtan uca testlerini yürütür. Aynı denetimi yerelde çalıştırmak için (Node 24):

```sh
node scripts/validate-workflows.mjs
node --test "scripts/*.test.mjs" "*/tests/*.test.mjs"
```

## Lisans

[MIT](LICENSE)
