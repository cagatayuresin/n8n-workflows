import test from 'node:test';
import assert from 'node:assert/strict';
import { calistir, oge, yanitOge } from './dugum.mjs';
import * as s from './sahte/icerik.mjs';

const ayar = async (ek = {}) => [oge({ ...(await calistir('Ayarlar'))[0].json, ...ek })];
const kaynaklar = await calistir('Kaynak Listesi');
const bos = { memurlar: s.memurlarListe([]), kariyer: '', sbb: '', osym: s.osymSayfa({}) };
async function ayristir(sayfalar) {
  const girdi = kaynaklar.map(({ json }) => {
    const g = typeof sayfalar[json.tur] === 'function' ? sayfalar[json.tur](json.url) : (sayfalar[json.tur] ?? bos[json.tur]);
    return typeof g === 'string' ? yanitOge(g, { statusCode: 200 }) : oge(g);
  });
  const { ilanlar, kaynaklar: durum } = (await calistir('İlanları Ayrıştır', girdi, { 'Kaynak Listesi': kaynaklar }))[0].json;
  return { ilanlar, durum: Object.fromEntries(durum.map((d) => [d.kaynak, d])) };
}
const memurlar = async (...liste) => (await ayristir({ memurlar: s.memurlarListe(liste) })).ilanlar;

test('Ayarlar: sohbet kimliği değiştirilmediyse anlaşılır hata verir', async () => {
  const { kod } = await import('./dugum.mjs');
  assert.throws(() => new Function(kod('Ayarlar'))(), /telegramChatId/);
});

test('memurlar.net: kart, tarih ve bağlantı okunur; aynı ilan bir kez alınır', async () => {
  const son = s.gun(20);
  const r = await memurlar({ no: 9001, baslik: 'Örnek Üniversitesi 5 Sözleşmeli Personel Alacak', son, eklenme: s.gun(-1) });
  assert.equal(r.length, 1); // 7 sayfada da var
  assert.equal(r[0].anahtar, 'memurlar:9001');
  assert.equal(r[0].baslik, 'Örnek Üniversitesi 5 Sözleşmeli Personel Alacak');
  assert.equal(r[0].son_basvuru, son);
  assert.equal(r[0].url, 'https://www.memurlar.net/ilan/9001/ornek-ilan.html');
});

test('memurlar.net: yanlış yazılmış yıl ilanı elemez, süresi geçen ve bayat ilan elenir', async () => {
  const r = await memurlar(
    { no: 1, baslik: 'Yılı yanlış yazılmış 2 memur alacak', son: s.gun(-340), eklenme: s.gun(-3) },
    { no: 2, baslik: 'Süresi dün dolan 2 memur alacak', son: s.gun(-1), eklenme: s.gun(-15) },
    { no: 3, baslik: 'Listede unutulmuş 2 memur alacak', eklenme: s.gun(-300) },
    { no: 4, baslik: 'Bugün son gün olan 2 memur alacak', son: s.gun(0), eklenme: s.gun(-15) });
  assert.deepEqual(r.map((i) => i.anahtar), ['memurlar:1', 'memurlar:4']);
  assert.equal(r[0].son_basvuru, null);
});

test('başlık elemesi: kesin alakasız elenir, karma ilan incelemeye kalır', async () => {
  const gecen = ['Örnek Belediyesi 246 memur, mühendis ve işçi alacak', 'Emniyet 38 kadrolu personel alacak: Avukat, psikolog', 'Örnek Bakanlığı 9 Sözleşmeli Bilişim Personeli Alacak', 'Örnek Bakanlığı 245 Personel Alacak', 'Örnek Belediyesi 4 zabıta memuru alacak'];
  const elenen = ['Örnek Üniversitesi Öğretim Üyesi Alım İlanı', 'Örnek AŞ 171 Makinist İşçi Alım İlanı', 'Örnek Kurumu 51 Eski Hükümlü Daimi İşçi Alacak', 'Örnek Bakanlığı Uzman Yardımcılığı Sınav Sonuçları', 'Örnek Bakanlığı 1.000 Hâkim ve Savcı Yardımcısı Alacak'];
  const r = await memurlar(...[...gecen, ...elenen].map((baslik, i) => ({ no: i + 1, baslik })));
  assert.deepEqual(r.map((i) => i.baslik), gecen);
});

test('sayfa yapısı değişirse veya 404 gelirse kaynak hatalı sayılır; bir sayfa yeterse sağlamdır', async () => {
  const kart = s.memurlarListe([{ no: 1, baslik: 'Örnek Belediyesi 2 memur alacak' }]);
  const tek = await ayristir({ memurlar: (u) => (u.endsWith('son-dakika-ilanlar') ? kart : { error: { message: '404' } }) });
  assert.equal(tek.durum['Memurlar.net'].tamam, true);
  const hic = await ayristir({ memurlar: '<html><div>yeni tasarım</div></html>' });
  assert.equal(hic.durum['Memurlar.net'].tamam, false);
  assert.match(hic.durum['Memurlar.net'].hata, /yapısı değişmiş/);
  const dort = await ayristir({ memurlar: { error: { message: 'Request failed with status code 404' } } });
  assert.match(dort.durum['Memurlar.net'].hata, /404/);
});

test('Kariyer Kapısı RSS ve SBB listesi okunur', async () => {
  const guid = '11111111-2222-3333-4444-555555555555';
  const { ilanlar } = await ayristir({
    kariyer: s.rss([{ guid, baslik: 'ÖRNEK KURUMU - SÖZLEŞMELİ PERSONEL ALIM İLANI' }]),
    sbb: s.sbbListe([{ kod: 'a%2bb', kurum: 'ÖRNEK BAKANLIĞI', baslik: '3 PROGRAMCI ALACAK', son: s.gun(12) }]),
  });
  const k = ilanlar.find((i) => i.kaynak === 'Kariyer Kapısı');
  assert.equal(k.anahtar, `https://kariyerkapisi.gov.tr/IlanDetay?i=${guid}`);
  const b = ilanlar.find((i) => i.kaynak === 'Kamu İlan (SBB)');
  assert.equal(b.baslik, 'ÖRNEK BAKANLIĞI 3 PROGRAMCI ALACAK');
  assert.equal(b.anahtar, 'sbb:örnek bakanlığı 3 programcı alacak'); // eski sürümle aynı anahtar
  assert.equal(b.son_basvuru, s.gun(12));
  assert.equal(b.detay, 'https://kamuilan.sbb.gov.tr/ilanDetay.aspx?kod=a%2bb');
});

test('ÖSYM: yalnız KPSS tercih duyurusu alınır ve lisans tablosuyla eşleşir', async () => {
  const t = (n, d) => ({ url: `https://dokuman.osym.gov.tr/t${n}.pdf`, baslik: `TABLO-${n}. POZİSYONLAR (${d} MEZUNLARI İÇİN)` });
  const { ilanlar, durum } = await ayristir({ osym: s.osymSayfa({
    duyurular: [
      { yol: '/kpss-20991-adaylardan-tercih-alinmasi-1', baslik: 'KPSS-2099/1: Adaylardan Tercih Alınması' },
      { yol: '/kpss-20982-yerlestirme-sonuclari-aciklandi', baslik: 'KPSS-2098/2: Tercih Yerleştirme Sonuçları Açıklandı' },
      { yol: '/2099-dgs-tercih-islemleri-basladi', baslik: '2099-DGS: Tercih İşlemleri Başladı' }],
    tablolar: [t(1, 'ORTAÖĞRETİM'), t(2, 'ÖN LİSANS'), t(3, 'LİSANS')],
  }) });
  assert.equal(ilanlar.length, 1);
  assert.equal(ilanlar[0].detay, 'https://dokuman.osym.gov.tr/t3.pdf');
  assert.equal((await ayristir({})).durum['ÖSYM Duyuru'].tamam, true); // açık tercih yok: hata değil
  assert.equal(durum['ÖSYM Duyuru'].tamam, true);
});

// ---------------------------------------------------------------- içerik ve istek
const ilan = (ek = {}) => [oge({ dedup_key: 'memurlar:1', url: 'https://www.memurlar.net/ilan/1/x.html', fetch_url: 'https://www.memurlar.net/ilan/1/x.html', source: 'Memurlar.net', title: 'Örnek Bakanlığı 4 Personel Alacak', son_basvuru: s.gun(10), deneme: 1, ...ek })];
const ortam = (i) => ({ 'Tek Tek İşle': i, 'Kaynak Listesi': kaynaklar, 'Kaynakları Çek': kaynaklar.map(({ json }) => oge(json.tur === 'sbb' ? { headers: { 'set-cookie': ['Oturum=abc; path=/; HttpOnly', 'B=2; path=/'] } } : {})) });

test('içerik: gövde alınır, menü alınmaz; metinde "bölüm" geçse de tablo görselleri eklenir', async () => {
  const html = s.memurlarDetay({ metin: 'Ekli listedeki bölümlerden mezun olmak.', tablo: [['Unvan', 'Adet'], ['Mühendis', '2']], gorseller: ['1/a.jpg', '1/b.jpg'] });
  const r = await calistir('İçeriği Ayıkla', [yanitOge(html)], ortam(ilan()));
  assert.equal(r.length, 2);
  assert.ok(r.every((x) => x.json.ek.tur === 'gorsel'));
  assert.match(r[0].json.metin, /Mühendis \| 2/);
  assert.doesNotMatch(r[0].json.metin, /reklam/);
});

test('içerik: Kariyer Kapısı metni, PDF eki, tarihleri ve başvuru bağlantısı', async () => {
  const k = { kurumAdi: 'ÖRNEK', ilanMetni: '[b]Şartlar[/b] [url=https://kariyerkapisi.gov.tr/Ups/ÖRNEK TABLO.pdf]TABLO[/url]', basTarih: '2099-01-02T09:00:00', bitTarih: '2099-01-14T13:00:00', eDevletServisURL: 'https://www.turkiye.gov.tr/ornek' };
  const [r] = await calistir('İçeriği Ayıkla', [yanitOge(JSON.stringify(k))], ortam(ilan({ source: 'Kariyer Kapısı' })));
  assert.equal(r.json.ek.url, 'https://kariyerkapisi.gov.tr/Ups/%C3%96RNEK%20TABLO.pdf');
  assert.equal(r.json.bitTarih, '2099-01-14');
  assert.equal(r.json.basvuruLinki, 'https://www.turkiye.gov.tr/ornek');
  assert.doesNotMatch(r.json.metin, /\[b\]/);
});

test('içerik: SBB eki liste sayfasının çereziyle istenir', async () => {
  const [r] = await calistir('İçeriği Ayıkla', ilan(), ortam(ilan({ source: 'Kamu İlan (SBB)', fetch_url: 'https://kamuilan.sbb.gov.tr/ilanDetay.aspx?kod=1' })));
  assert.equal(r.json.cerez, 'Oturum=abc; B=2');
  assert.equal(r.json.ek.tur, 'pdf');
});

const istekHazirla = async (icerik, girdi, i = ilan(), a = {}) => (await calistir('İsteği Hazırla', girdi, { Ayarlar: await ayar(a), 'Tek Tek İşle': i, 'İçeriği Ayıkla': icerik }))[0].json;
const ek = (tur, metin = '') => oge({ metin, hata: null, ek: { url: 'https://x/' + tur, tur } });

test('istek: görsel ve PDF metni modele gider, ikinci denemede yedek model kullanılır', async () => {
  const icerik = [ek('pdf'), ek('gorsel')];
  const r = await istekHazirla(icerik, [oge({ text: 'PDF tablosu '.repeat(30) }, s.pdf(['x'])), oge({}, s.jpeg())]);
  assert.equal(r.gorselSayisi, 1);
  assert.equal(r.istek.messages[1].images.length, 1);
  assert.match(r.istek.messages[1].content, /PDF tablosu/);
  const a = (await ayar())[0].json;
  assert.equal(r.istek.model, a.model);
  const r2 = await istekHazirla(icerik, [oge({}), oge({}, s.jpeg())], ilan({ deneme: 2 }));
  assert.equal(r2.istek.model, a.yedekModel);
  assert.equal(r2.okunamayan.length, 1);
});

test('istek: taranmış PDF içindeki sayfa görselleri çıkarılır', async () => {
  const taranmis = Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj << /Filter /DCTDecode >>\nstream\n'), s.jpeg(40000), Buffer.from('\nendstream endobj')]);
  const r = await istekHazirla([ek('pdf')], [oge({ text: ' ' }, taranmis)]);
  assert.equal(r.gorselSayisi, 1);
});

test('istek: içerik yoksa modele sorulmaz', async () => {
  const r = await istekHazirla([oge({ metin: '', hata: null, ek: null })], [oge({ metin: '' })]);
  assert.equal(r.istek, null);
  assert.ok(r.hata);
});

// ---------------------------------------------------------------- karar ve mesaj
const METIN = 'Bilgisayar Mühendisliği mezunu, KPSSP3 en az 70 (yetmiş) puan, 4 programcı';
async function karar(cevap, { istek = {}, i = {}, a = {} } = {}) {
  const ist = { istek: { model: 'm' }, kaynakMetin: METIN, gorselSayisi: 0, okunamayan: [], hata: null, ...istek };
  const y = cevap?.error ? oge(cevap) : yanitOge(JSON.stringify({ message: { content: typeof cevap === 'string' ? cevap : JSON.stringify(cevap) } }));
  return (await calistir('Karar ve Mesaj', [y], { Ayarlar: await ayar(a), 'Tek Tek İşle': ilan(i), 'İsteği Hazırla': [oge(ist)] }))[0].json;
}

test('mesaj: uygun tek kadroda bütün kritik bilgiler var, kısa ve HTML güvenli', async () => {
  const r = await karar(s.yanit({ kurum: 'Örnek <Bakanlığı> & Ortakları' }));
  assert.equal(r.durum, 'gonder');
  for (const p of ['🟢 <b>Örnek &lt;Bakanlığı&gt; &amp; Ortakları</b>', '4 Programcı · 4/B sözleşmeli', '🎓 Bilgisayar, Yazılım Müh.', '📊 KPSS P3, en az 70', '📍 Ankara', '🎂 35 yaşını doldurmamış', '🧰 3 yıl · Java, SQL', '📝 Sözlü sınav', '⏳ Son başvuru', '">İlan</a>']) assert.ok(r.mesaj.includes(p), `eksik: ${p}\n${r.mesaj}`);
  assert.doesNotMatch(r.mesaj, /null|undefined|👤|🌐/);
  assert.ok(r.mesaj.length < 900);
});

test('mesaj: çok kadroda en çok 5 satır yazılır, ortak bilgi tekrarlanmaz', async () => {
  const kadrolar = Array.from({ length: 7 }, (_, n) => ({ unvan: `Uzman ${n + 1}`, adet: 1, bolum: n % 2 ? 'Yazılım Mühendisliği, Bilgisayar Mühendisliği' : 'Bilgisayar Mühendisliği, Yazılım Mühendisliği', puan_turu: 'P1', taban_puan: 70, yer: 'Ankara' }));
  const { mesaj } = await karar(s.yanit({ kadrolar }));
  assert.equal((mesaj.match(/▪️/g) || []).length, 5);
  assert.match(mesaj, /\+2 kadro/);
  assert.equal((mesaj.match(/KPSS P1/g) || []).length, 1);
  assert.equal((mesaj.match(/Müh\./g) || []).length, 1); // sıra farkı ayrı bölüm sayılmaz
});

test('mesaj: her şeyi aynı olan satırlar toplanır', async () => {
  const k = s.yanit().kadrolar[0];
  assert.match((await karar(s.yanit({ kadrolar: [k, { ...k, adet: 2 }] }))).mesaj, /\n6 Programcı/);
});

test('karar: uygun olmayan ve yalnız ön lisans/ortaöğretim kadrosu elenir', async () => {
  assert.equal((await karar(s.yanit({ uygunluk: 'hayir', kadrolar: [] }))).durum, 'elendi');
  const onLisans = [{ unvan: 'Tekniker', adet: 2, bolum: 'Bilgisayar Programcılığı', puan_turu: 'KPSS P93', taban_puan: 70 }];
  assert.equal((await karar(s.yanit({ kadrolar: onLisans }))).durum, 'elendi');
});

test('karar: belirsiz ilan 🟡 gider, ayar kapalıysa gitmez', async () => {
  const c = s.yanit({ uygunluk: 'belirsiz', kadrolar: [] });
  assert.match((await karar(c)).mesaj, /^🟡/);
  assert.equal((await karar(c, { a: { belirsizleriGonder: false } })).durum, 'elendi');
});

test('doğrulama: metinde olmayan taban puan ve tarih mesaja girmez', async () => {
  const c = s.yanit({ basvuru_bitis: '2098-05-05' });
  c.kadrolar[0].taban_puan = 85;
  const r = await karar(c, { i: { son_basvuru: null } });
  assert.doesNotMatch(r.mesaj, /85|2098/);
  const gorselli = await karar(c, { i: { son_basvuru: null }, istek: { gorselSayisi: 2 } });
  assert.match(gorselli.mesaj, /en az 85/); // değer görselden gelmiş olabilir
});

test('karar: görselden yanlış okunan tarih geçerli ilanı elemez, kaynağın tarihi eler', async () => {
  const c = s.yanit({ basvuru_bitis: s.gun(-5) });
  assert.equal((await karar(c, { i: { son_basvuru: null }, istek: { gorselSayisi: 1 } })).durum, 'gonder');
  assert.equal((await karar(c, { istek: { gorselSayisi: 1 } })).son_basvuru, s.gun(10));
  assert.equal((await karar(s.yanit(), { istek: { bitTarih: s.gun(-1) } })).durum, 'elendi');
});

test('mesaj: alan bilgisi puanı ve yaklaşan son gün belirtilir', async () => {
  const c = s.yanit();
  c.kadrolar[0].puan_turu = 'P12, P18';
  const r = await karar(c, { i: { son_basvuru: s.gun(2) } });
  assert.match(r.mesaj, /⚠️ Alan bilgisi puanı ister \(P12, P18\)/);
  assert.match(r.mesaj, /2 gün kaldı/);
});

test('hata: ilk denemelerde bekler, üçüncüde ham bağlantıyla 🟡 gider', async () => {
  for (const bozuk of ['JSON değil', { error: { message: 'timeout' } }]) {
    assert.equal((await karar(bozuk, { i: { deneme: 1 } })).durum, 'bekliyor');
    const r = await karar(bozuk, { i: { deneme: 3 } });
    assert.equal(r.durum, 'gonder');
    assert.match(r.mesaj, /^🟡[\s\S]*Şartlar otomatik okunamadı[\s\S]*memurlar\.net\/ilan\/1\//);
  }
});

test('tekrar izi: aynı ilan farklı kaynaktan aynı izi verir, farklı kadro vermez', async () => {
  const a = await karar(s.yanit({ kurum: 'Örnek Üniversitesi' }));
  const b = await karar(s.yanit({ kurum: 'T.C. ÖRNEK ÜNİVERSİTESİ REKTÖRLÜĞÜ' }), { i: { source: 'Kariyer Kapısı' } });
  const c = s.yanit({ kurum: 'Örnek Üniversitesi' }); c.kadrolar[0].unvan = 'Mühendis';
  assert.ok(a.parmak_izi);
  assert.equal(a.parmak_izi, b.parmak_izi);
  assert.notEqual(a.parmak_izi, (await karar(c)).parmak_izi);
});

test('ÖSYM tablosu: kurum kodu nitelik koduyla karışmaz, adetler toplanır', async () => {
  const satir = (no, sb, kurum, unvan, il, adet, kodlar) => `${no} ${sb} \n${kurum} ${unvan} \n${il} TAŞRA \n${adet} \n${kodlar}\n`;
  const tablo = 'BAŞLIK '.repeat(40) + '\n' + [
    satir('303015659', '4531', 'ÖRNEK İL MÜDÜRLÜĞÜ', 'BÜRO PERSONELİ', 'DENİZLİ', 9, '4597'),
    satir('303015660', '1111', 'ÖRNEK İL MÜDÜRLÜĞÜ', 'MÜHENDİS', 'ANKARA', 2, '4531 7332'),
    satir('303015661', '2222', 'ÖRNEK İL MÜDÜRLÜĞÜ', 'MÜHENDİS', 'İZMİR', 1, '4531')].join('');
  const i = ilan({ source: 'ÖSYM Duyuru', title: 'KPSS-2099/1: Tercih Alınması' });
  const r = await istekHazirla([ek('pdf')], [oge({ text: tablo }, s.pdf(['x']))], i);
  assert.equal(r.osym.okundu, true);
  assert.deepEqual(r.osym.kadrolar, [{ unvan: 'MÜHENDİS', bolum: 'Bilgisayar Mühendisliği', adet: 3, iller: { ANKARA: 2, İZMİR: 1 } }]);
  const k = (await calistir('Karar ve Mesaj', [oge({})], { Ayarlar: await ayar(), 'Tek Tek İşle': i, 'İsteği Hazırla': [oge(r)] }))[0].json;
  assert.match(k.mesaj, /3 MÜHENDİS/);
  const engelli = await istekHazirla([ek('pdf')], [oge({ text: '' }, Buffer.from('<html>Erişim Engellendi</html>'))], i);
  const sonuc = async (deneme) => (await calistir('Karar ve Mesaj', [oge({})], { Ayarlar: await ayar(), 'Tek Tek İşle': ilan({ ...i[0].json, deneme }), 'İsteği Hazırla': [oge(engelli)] }))[0].json;
  assert.equal((await sonuc(1)).durum, 'bekliyor'); // tablo inmediyse önce yeniden denenir
  assert.match((await sonuc(3)).mesaj, /^🟡/);
});

test('kaynak uyarısı 3. turda bir kez gelir', async () => {
  const u = async (n) => (await calistir('Kaynak Uyarısı', [oge({ source: 'X', fail_count: n, last_error: '<404>' })])).length;
  assert.deepEqual([await u(0), await u(1), await u(3), await u(4), await u(48)], [0, 0, 1, 0, 1]);
});
