-- Akışın önceki sürümünden kalmış bir veritabanı: eski kolonlar, eski anahtarlar, eski kaynak adları.
CREATE TABLE kamu_ilanlar_aday (
  dedup_key text NOT NULL, url text NOT NULL, fetch_url text, source text NOT NULL, title text NOT NULL,
  category text, published_at text, hot boolean NOT NULL DEFAULT false, title_key text,
  dup_in_run boolean NOT NULL DEFAULT false, first_seen timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX kamu_ilanlar_aday_dedup_key_uq ON kamu_ilanlar_aday (dedup_key);
CREATE TABLE kamu_kaynaklar_aday (source text PRIMARY KEY, first_ok timestamptz, fail_count int NOT NULL DEFAULT 0, last_error text);

INSERT INTO kamu_ilanlar_aday (dedup_key, url, source, title, first_seen) VALUES
  ('https://www.memurlar.net/ilan/100/eski-ilan.html', 'https://www.memurlar.net/ilan/100/eski-ilan.html', 'Memurlar 4/B', 'Eski memurlar ilanı', now() - interval '9 days'),
  ('https://www.memurlar.net/ilan/100/eski-ilan-yeni-ad.html', 'https://www.memurlar.net/ilan/100/eski-ilan-yeni-ad.html', 'Memurlar Genel', 'Eski memurlar ilanı', now() - interval '8 days'),
  ('https://kariyerkapisi.gov.tr/IlanDetay?i=00000000-0000-0000-0000-000000000001', 'https://kariyerkapisi.gov.tr/IlanDetay?i=00000000-0000-0000-0000-000000000001', 'Kariyer Kapısı', 'ESKİ KURUM - SÖZLEŞMELİ PERSONEL ALIM İLANI', now() - interval '9 days'),
  ('sbb:eski kurum 2 memur alacak', 'https://kamuilan.sbb.gov.tr/', 'Kamu İlan (SBB)', 'ESKİ KURUM 2 MEMUR ALACAK', now() - interval '9 days');
INSERT INTO kamu_kaynaklar_aday (source, first_ok)
SELECT source, min(first_seen) FROM kamu_ilanlar_aday GROUP BY source UNION ALL SELECT 'ÖSYM Duyuru', now();
