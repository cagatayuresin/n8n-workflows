import test from 'node:test';
import assert from 'node:assert/strict';
import { calistir, kod, oge, yanitOge } from './dugum.mjs';
import * as s from './sahte/icerik.mjs';

const varsayilan = (await calistir('Ayarlar', [], { 'Her Sabah': [], 'Elle Çalıştır': [] }))[0].json;
const ayar = (ek = {}) => [oge({ ...varsayilan, ...ek })];
const kaynaklar = (gun) => calistir('Kaynak Listesi', [], { 'Tabloları Hazırla': [oge({ gun })] });
async function ayristir(ver, gun = 3) {
  const k = await kaynaklar(gun);
  const girdi = k.map(({ json }) => { const y = ver(json); return Buffer.isBuffer(y) || typeof y === 'string' ? oge({ statusCode: 200 }, Buffer.from(y)) : oge(y); });
  const r = (await calistir('İlanları Ayrıştır', girdi, { 'Kaynak Listesi': k }))[0].json;
  return { ilanlar: r.ilanlar, durum: Object.fromEntries(r.kaynaklar.map((d) => [d.kaynak, d])) };
}

// ---------------------------------------------------------------- ayarlar ve kaynaklar
test('Ayarlar: sohbet kimliği yazılmadıysa ya da durum yanlışsa anlaşılır hata verir', () => {
  const dene = (k) => () => new Function('$', k)(() => ({ isExecuted: false }));
  assert.throws(dene(kod('Ayarlar')), /telegramChatId/);
  assert.throws(dene(kod('Ayarlar').replace('TELEGRAM_SOHBET_KIMLIGI', '-1').replace("durum: 'ogrenci'", "durum: 'öğrenci'")), /yuksekLisans\.durum/);
});

test('Ayarlar: sıfırlama yalnız elle çalıştırınca geçerli', () => {
  const dene = (calisan) => new Function('$', kod('Ayarlar').replace('TELEGRAM_SOHBET_KIMLIGI', '-1').replace("elleCalistirinca: 'normal'", "elleCalistirinca: 'sifirla'"))((ad) => ({ isExecuted: ad === calisan }))[0].json;
  assert.equal(dene('Elle Çalıştır').sifirla, true);
  assert.equal(dene('Her 30 Dakikada').sifirla, false);
  assert.equal(dene('Her Sabah').sifirla, false);
  assert.equal(dene('Her Sabah').sabah, true);
});

test('Kaynak Listesi: gazete son günlerden, memurlar.net yedek olarak okunur', async () => {
  const az = (await kaynaklar(3)).map((i) => i.json), cok = (await kaynaklar(16)).map((i) => i.json);
  assert.deepEqual([az.filter((k) => k.tur === 'rg').length, az.length], [3, 5]);
  assert.deepEqual([cok.filter((k) => k.tur === 'rg').length, cok.length], [16, 22]);
  const t = s.gun(0);
  assert.equal(az[0].url, `https://www.resmigazete.gov.tr/ilanlar/eskiilanlar/${t.slice(0, 4)}/${t.slice(5, 7)}/${t.replace(/-/g, '')}-4.htm`);
});

test('Resmî Gazete: üniversite ilanları Türkçe harfleri bozulmadan okunur, gazetesiz gün hata sayılmaz', async () => {
  const bugun = s.gun(0);
  const { ilanlar, durum } = await ayristir((k) => {
    if (k.tur === 'memurlar') return s.memurlarListe([{ no: 1, baslik: 'Örnek Üniversitesi Araştırma Görevlisi Alacak', eklenme: bugun, son: s.gun(9) }]);
    if (k.tarih !== bugun) return { error: { message: 'Request failed with status code 404' } };
    return s.rgSayfa(bugun, [
      { no: 1, baslik: 'Iğdır Çağ Şehir Üniversitesi Rektörlüğünden:', bolunmus: true },
      { no: 2, baslik: 'Örnek Belediye Başkanlığından:' }, { no: 3, baslik: 'Örnek Yüksek Teknoloji Enstitüsü Rektörlüğünden:' }]);
  });
  assert.deepEqual(durum['Resmî Gazete'], { kaynak: 'Resmî Gazete', tamam: true, eksik: false, hata: null });
  const rg = ilanlar.filter((i) => i.kaynak === 'Resmî Gazete');
  assert.deepEqual(rg.map((i) => i.baslik.replace(/\s+/g, ' ')), ['Iğdır Çağ Şehir Üniversitesi', 'Örnek Yüksek Teknoloji Enstitüsü']);
  assert.match(rg[0].url, new RegExp(`/${bugun.replace(/-/g, '')}-4-1\\.pdf$`));
  const m = ilanlar.find((i) => i.kaynak === 'Memurlar.net');
  assert.deepEqual([m.anahtar, m.son_basvuru, m.kurum], ['memurlar:1', s.gun(9), 'ornek universitesi']);
});

test('sayfa yapısı değişirse ya da site hata verirse kaynak hatalı sayılır', async () => {
  const bos = await ayristir(() => '<html><body>yeni tasarım</body></html>');
  for (const d of Object.values(bos.durum)) { assert.equal(d.tamam, false); assert.match(d.hata, /yapısı değişmiş/); }
  const kapali = await ayristir(() => ({ error: { message: 'Request failed with status code 503' } }));
  assert.equal(kapali.durum['Resmî Gazete'].tamam, false);
  assert.match(kapali.durum['Resmî Gazete'].hata, /503/);
});

// ---------------------------------------------------------------- içerik ve istek
const RG = { dedup_key: 'rg:1', source: 'Resmî Gazete', title: 'Örnek Teknik Üniversitesi', url: 'https://x/1.pdf', yayin: s.gun(-1), son_basvuru: null, deneme: 1 };
const PDF_EK = { url: 'https://x/1.pdf', tur: 'pdf' };
const UZUN = 'Bilgisayar Mühendisliği alanında Araştırma Görevlisi alınacaktır. ' + 'Bu cümle yalnız uzunluk için eklenmiş uydurma bir metindir. '.repeat(8);
async function istek({ metin = '', sayfa = '', dosya, ilan = RG, ek = PDF_EK, ayarlar = {} } = {}) {
  return (await calistir('İsteği Hazırla', [oge({ text: metin }, dosya)], {
    Ayarlar: ayar(ayarlar), 'Tek Tek İşle': [oge(ilan)], 'İçeriği Ayıkla': [oge({ metin: sayfa, hata: null, ek })],
  })).map((i) => i.json);
}

test('memurlar.net ilanı: metin ve ekler alınır, sayfanın reklam bölümü alınmaz', async () => {
  const ilan = [oge({ ...RG, source: 'Memurlar.net' })];
  const r = await calistir('İçeriği Ayıkla', [yanitOge(s.memurlarDetay('Örnek Üniversitesi 2 öğretim görevlisi alacak', ['//common.memurlar.net/a.pdf', 'https://common.memurlar.net/job/advert/documents/1/2.jpg', 'https://x/logo.png']))], { 'Tek Tek İşle': ilan });
  assert.deepEqual(r.map((i) => i.json.ek), [{ url: 'https://common.memurlar.net/a.pdf', tur: 'pdf' }, { url: 'https://common.memurlar.net/job/advert/documents/1/2.jpg', tur: 'gorsel' }]);
  assert.match(r[0].json.metin, /2 öğretim görevlisi alacak/);
  assert.doesNotMatch(r[0].json.metin, /reklam/);
  const hata = await calistir('İçeriği Ayıkla', [oge({ error: { message: 'zaman aşımı' } })], { 'Tek Tek İşle': ilan });
  assert.match(hata[0].json.hata, /zaman aşımı/);
});

test('taranmış PDF: şeritler doğru sırada birleşir, yan duran sayfa düzelir, palet renkleri çözülür', async () => {
  const [r] = await istek({ dosya: s.taramaPdf() });
  const g = r.istek.messages[1].images;
  assert.deepEqual([r.hata, r.gorselSayisi, r.okunamayan, g.length], [null, 1, 0, 1]);
  const p = s.pngAc(Buffer.from(g[0], 'base64'));
  assert.deepEqual([p.en, p.boy], [600, 400]);
  assert.deepEqual([p.nokta(10, 10), p.nokta(290, 190), p.nokta(310, 10), p.nokta(10, 210), p.nokta(590, 390)], [0, 0, 15, 15, 15]);
});

test('çözülemeyen tarama biçimi sessizce atlanmaz', async () => {
  const [r] = await istek({ dosya: s.taramaPdf({ ccitt: true }) });
  assert.equal(r.istek, null);
  assert.match(r.hata, /okunamayan biçimde/);
});

test('ön eleme: metni okunan ilanda unvan ya da alan yoksa yapay zekâya sorulmaz', async () => {
  const pdf = s.metinPdf(['x']);
  const ele = async (metin) => (await istek({ metin: metin + ' dolgu metni '.repeat(40), dosya: pdf }))[0].ele;
  assert.match(await ele('Bilgisayar Mühendisliği bölümüne Doktor Öğretim Üyesi alınacaktır.'), /unvanda/);
  assert.match(await ele('Tarih bölümüne Arş. Gör. alınacaktır.'), /alanla/);
  assert.equal(await ele('Bilgisayar Müh. bölümüne ARŞ.\nGÖR. alınacaktır.'), undefined);
  assert.equal(await ele('Bilgisayar Müh. bölümüne Öğr. Gör. alınacaktır.'), undefined);
});

test('uzun ilan örtüşen parçalara bölünür, son denemelerde yedek model kullanılır', async () => {
  const r = await istek({ metin: UZUN + 'a'.repeat(90000), dosya: s.metinPdf(['x']) });
  assert.equal(r.length, 3);
  assert.ok(r.every((x, i) => x.parca === i + 1 && x.parcaSayisi === 3 && x.istek.model === varsayilan.model));
  const [y] = await istek({ metin: UZUN, dosya: s.metinPdf(['x']), ilan: { ...RG, deneme: 2 } });
  assert.equal(y.istek.model, varsayilan.yedekModel);
});

test('modele adayın alanı söylenir, öğrenim durumu söylenmez; başka bölüm ayardan gelir', async () => {
  const [r] = await istek({ metin: UZUN, dosya: s.metinPdf(['x']) });
  const sistem = r.istek.messages[0].content;
  assert.match(sistem, /şu alanlardan biri geçiyor: Bilgisayar Mühendisliği\./);
  assert.doesNotMatch(sistem, /adayın düzeyi|tez aşaması/i);
  const [b] = await istek({ metin: UZUN, dosya: s.metinPdf(['x']), ayarlar: { lisans: ['Makine Mühendisliği'], yuksekLisans: { durum: 'yok', alan: '' } } });
  assert.match(b.istek.messages[0].content, /geçiyor: Makine Mühendisliği\./);
});

// ---------------------------------------------------------------- karar
async function karar(cevap, { ilan = {}, ayarlar = {}, istekEk = {} } = {}) {
  const c = (Array.isArray(cevap) ? cevap : [cevap]).map((y) => yanitOge(JSON.stringify(y?.error ? y : { message: { content: typeof y === 'string' ? y : JSON.stringify(y) } })));
  const ist = c.map((_, i) => oge({ istek: {}, hata: null, kaynakMetin: '', gorselSayisi: 1, okunamayan: 0, atlanan: 0, model: 'm', parca: i + 1, ...istekEk }));
  return (await calistir('Karar ve Mesaj', c, { Ayarlar: ayar(ayarlar), 'Tek Tek İşle': [oge({ ...RG, ...ilan })], 'İsteği Hazırla': ist }))[0].json;
}
const tek = async (sart, ek = {}, ayarlar = {}) => {
  const r = await karar(s.yanit({ kadrolar: [s.kadro({ sart, ...ek })] }), { ayarlar });
  return r.analiz.kadrolar[0];
};

test('öğrenim düzeyi ve alan şart metninden okunur, modelin etiketine bakılmaz', async () => {
  const B = 'Bilgisayar Mühendisliği';
  const tablo = [
    // şart, düzey, yüksek lisans öğrencisi (tez aşamasında) için sonuç
    [`${B} lisans mezunu olup, aynı alanda tezli yüksek lisans yapıyor olmak.`, 'yl_ogrenci', 'uygun'],
    ['Bilgisayar Mühendisliğ i veya Veri Mühendisliğ i Anabilim Dal ında tezli yüksek lisans yap ıyor olmak', 'yl_ogrenci', 'uygun'],
    [`${B} lisans mezunu olup Kontrol Mühendisliği alanında tezli yüksek lisans yapıyor olmak`, 'yl_ogrenci', 'degil'],
    [`${B} lisans mezunu olup yazılım alanında tezli yüksek lisans yapıyor olmak`, 'yl_ogrenci', 'belirsiz'],
    [`${B} lisans mezunu olup yüksek lisans veya doktora yapıyor olmak`, 'yl_ogrenci', 'uygun'],
    [`${B} lisans mezunu olup yüksek lisans yapmış veya yapıyor olmak`, 'yl_ogrenci', 'uygun'],
    [`${B} lisans mezunu olmak, bu alanda tezli yüksek lisans yapmış veya doktora yapıyor olmak`, 'yl_mezun', 'yakinda'],
    [`Lisans ve yüksek lisansını ${B} alanında almış olmak. 5 yıl ders verme tecrübesine sahip olmak`, 'yl_mezun', 'yakinda'],
    [`Herhangi bir mühendislik programından lisans mezunu olmak. ${B} alanlarının birinde doktora yapıyor olmak. (Not: Atanmaya hak kazanan aday lisansüstü eğitimine devam edecektir.)`, 'dr_ogrenci', 'degil'],
    [`${B} lisans mezunu olup aynı alanda doktora yapmış olmak`, 'dr_mezun', 'degil'],
    [`${B}, Robotik Anabilim Dalı tezli yüksek lisans öğrencisi veya ${B} doktora öğrencisi olmak`, 'yl_ogrenci', 'uygun'],
    [`Elektrik Mühendisliği veya ${B} bölümlerinden mezun olmak ve bu alanlardan birinde veya mekatronik mühendisliğinde tezli yüksek lisans yapıyor olmak`, 'yl_ogrenci', 'uygun'],
    ['Bilgisayar, Yazılım veya Elektrik-Elektronik Mühendisliği lisans mezunu olup bu alanlarda yüksek lisans yapıyor olmak', 'yl_ogrenci', 'uygun'],
    ['Bilgisayar ve Öğretim Teknolojileri veya Elektrik Mühendisliği lisans mezunu olup bu alanlarda yüksek lisans yapıyor olmak', 'yl_ogrenci', 'degil'],
    [`${B} lisans mezunu olmak. ${B} alanında doçent ünvanını almış olmak`, 'dr_mezun', 'degil'],
    ['Fizik veya Kimya programlarının herhangi birinden lisans mezunu olmak', 'lisans', 'degil'],
    ['Lisans programlarının herhangi birinden mezun olmak', 'lisans', 'uygun'],
    [`${B} lisans mezunu olmak, tezli yüksek lisans öğrencisi olup tez aşamasına geçmemiş olmak`, 'yl_ogrenci', 'degil'],
  ];
  for (const [sart, duzey, durum] of tablo) {
    const k = await tek(sart, { ogrenim: 'dr_mezun' });
    assert.deepEqual([k.ogrenim, k.durum], [duzey, durum], sart);
  }
});

test('profil değişince karar değişir', async () => {
  const mezunSart = 'Bilgisayar Mühendisliği lisans mezunu olup aynı alanda tezli yüksek lisans yapmış olmak';
  const tezSart = 'Bilgisayar Mühendisliği alanında tezli yüksek lisans yapıyor olmak, tez aşamasına geçmemiş olmak';
  const yl = (durum, tez = false) => ({ yuksekLisans: { durum, alan: 'Bilgisayar Mühendisliği', tezAsamasinda: tez } });
  assert.equal((await tek(mezunSart, {}, yl('mezun'))).durum, 'uygun');
  assert.equal((await tek(mezunSart, {}, yl('yok'))).durum, 'degil');
  assert.equal((await tek(tezSart, {}, yl('ogrenci', false))).durum, 'uygun');
  assert.equal((await tek('Makine Mühendisliği lisans mezunu olmak', {}, { ...yl('yok'), lisans: ['Makine Mühendisliği'] })).durum, 'uygun');
});

test('öğretim görevlisinde yüksek lisans mezuniyeti yazmıyorsa kontrol edilmesi istenir', async () => {
  const k = await tek('Bilgisayar Mühendisliği lisans mezunu olmak', { unvan: 'Öğr. Gör.' });
  assert.deepEqual([k.unvan, k.durum], ['Öğretim Görevlisi', 'belirsiz']);
  assert.match(k.not, /genel şartlar/);
});

test('mesaj: uygun kadro şartları, puanı, tarihi ve bağlantısıyla yazılır', async () => {
  const r = await karar(s.yanit({ kadrolar: [s.kadro({ adet: 2 }), s.kadro({ unvan: 'Doçent' })], giris_sinavi: s.gun(25), basvuru_adresi: 'personel.ornek.edu.tr' }), { ayarlar: { puanlar: { ales: 80, dil: 45 } } });
  assert.equal(r.durum, 'gonder');
  assert.equal(r.son_basvuru, s.gun(13)); // dünden başlayarak 15 gün
  for (const p of ['🟢 <b>Örnek Teknik Üniversitesi</b>', '2 Araştırma Görevlisi', 'yüksek lisans yapıyor olmak', 'ALES SAY 70 ✅', 'Dil 50 ⚠️', `Son başvuru ${s.trTarih(s.gun(13))}`, `Giriş sınavı ${s.trTarih(s.gun(25))}`, 'href="https://x/1.pdf"', 'https://personel.ornek.edu.tr']) assert.ok(r.mesaj.includes(p), `${p}\n${r.mesaj}`);
  assert.doesNotMatch(r.mesaj, /Doçent/);
  assert.equal(r.ozet, '2 Araştırma Görevlisi');
});

test('uzun bölüm listesi kısalır, istenen düzey mesajda kalır', async () => {
  const liste = ['Yazılım', 'Endüstri', 'Makine', 'Kimya', 'Gıda', 'Çevre', 'İnşaat', 'Jeoloji'].map((x) => `${x} Mühendisliği`).join(', ');
  const r = await karar(s.yanit({ yas: '35', kadrolar: [s.kadro({ sart: `${liste}, Bilgisayar Mühendisliği bölümlerinin birinden lisans mezunu olmak ve bu alanlardan birinde tezli yüksek lisans yapıyor olmak` })] }));
  assert.match(r.mesaj, /📋 Bilgisayar Mühendisliği \(ve 8 bölüm daha\) bölümlerinin birinden lisans mezunu olmak ve bu alanlardan birinde tezli yüksek lisans yapıyor olmak\n/);
  assert.match(r.mesaj, /🎂 35 yaşını doldurmamış/);
});

test('mesajdaki ilan metni Telegram biçimini bozamaz', async () => {
  const r = await karar(s.yanit({ kadrolar: [s.kadro({ birim: '<b>A & B' })] }));
  assert.ok(r.mesaj.includes('&lt;b&gt;A &amp; B'));
});

test('mezun olunca uygun kadro yalnız istenirse gelir', async () => {
  const y = s.yanit({ kadrolar: [s.kadro({ sart: 'Bilgisayar Mühendisliği alanında tezli yüksek lisans yapmış olmak' })] });
  const kapali = await karar(y);
  assert.deepEqual([kapali.durum, /yl_mezun/.test(kapali.neden)], ['elendi', true]);
  const acik = await karar(y, { ayarlar: { mezunOluncaUygunlariGonder: true } });
  assert.match(acik.mesaj, /^🔵[\s\S]*mezun olunca/);
});

test('örtüşen parçalarda ve özet tabloda iki kez okunan satır bir kez yazılır', async () => {
  const r = await karar([s.yanit({ kadrolar: [s.kadro(), s.kadro({ sart: 'null' })] }), s.yanit({ kadrolar: [s.kadro({ bolum: 'Bilgisayar Mühendisliği Bölümü' })] })]);
  assert.deepEqual([r.durum, r.analiz.kadrolar.length], ['gonder', 1]);
  const tam = s.kadro().sart;
  const t = await karar([s.yanit({ kadrolar: [s.kadro({ sart: 'Bilgisayar Mühendisliği lisans mezunu olup aynı alanda tezli yüksek' })] }), s.yanit({ kadrolar: [s.kadro({ sart: tam.replace('alanda', 'alanlarda') })] }), s.yanit()]);
  assert.equal(t.analiz.kadrolar.length, 1);
  const farkli = await karar([s.yanit(), s.yanit({ kadrolar: [s.kadro({ bolum: 'Yapay Zekâ Mühendisliği' })] })]);
  assert.equal(farkli.analiz.kadrolar.length, 2);
});

test('yapay zekâ hatası, yarım yanıt ve şartı okunamayan satır: önce yeniden denenir, sonra kaybolmaz', async () => {
  const yarim = JSON.stringify(s.yanit({ kadrolar: [s.kadro(), s.kadro({ bolum: 'İkinci' })] })).slice(0, -260);
  const sartsiz = s.yanit({ kadrolar: [s.kadro({ sart: 'null' })] });
  for (const [ad, c, son] of [['hata', { error: 'meşgul' }, '🟡'], ['yarım', yarim, '🟢'], ['şartsız', sartsiz, '🟡'], ['bozuk', 'özür dilerim', '🟡']]) {
    const ilk = await karar(c);
    assert.deepEqual([ilk.durum, ilk.mesaj], ['bekliyor', null], ad);
    const sonuncu = await karar(c, { ilan: { deneme: 3 } });
    assert.equal(sonuncu.durum, 'gonder', ad);
    assert.ok(sonuncu.mesaj.startsWith(son), `${ad}\n${sonuncu.mesaj}`);
    assert.ok(sonuncu.mesaj.includes('https://x/1.pdf'), ad);
  }
});

test('süresi geçen, ili listede olmayan ve uygun kadrosu olmayan ilan elenir', async () => {
  assert.match((await karar(s.yanit({ basvuru_bitis: s.gun(-1) }), { ilan: { yayin: s.gun(-16) } })).neden, /süresi geçmiş/);
  const ankara = { ilan: { title: 'Ankara Örnek Üniversitesi' } };
  assert.match((await karar(s.yanit(), { ...ankara, ayarlar: { iller: ['İzmir'] } })).neden, /il listede yok: Ankara/);
  assert.equal((await karar(s.yanit(), { ...ankara, ayarlar: { iller: ['ankara'] } })).durum, 'gonder');
  const yok = await karar(s.yanit({ kadrolar: [], sonuc: 'yok', gerekce: 'Alan geçmiyor' }));
  assert.deepEqual([yok.durum, yok.neden], ['elendi', 'Alan geçmiyor']);
});

test('metni okunan ilanda metinde geçmeyen puan ve tarih yazılmaz', async () => {
  const r = await karar(s.yanit({ kadrolar: [s.kadro({ ales: 85, dil: 50 })], giris_sinavi: s.gun(25) }), { istekEk: { gorselSayisi: 0, kaynakMetin: 'Yabancı dil en az 50 puan' } });
  assert.match(r.mesaj, /Dil 50/);
  assert.doesNotMatch(r.mesaj, /85|Giriş sınavı/);
});

test('ilanın okunamayan bölümü varsa mesajda belirtilir', async () => {
  assert.match((await karar(s.yanit(), { istekEk: { okunamayan: 2 } })).mesaj, /bir bölümü okunamadı/);
});

// ---------------------------------------------------------------- hatırlatma ve uyarı
test('hatırlatma: son günü yaklaşan ilan bir kez, pazartesi açık ilanların listesi', async () => {
  const i = (no, kalan, hatirlatildi = false) => oge({ dedup_key: `rg:${no}`, title: `Üniversite ${no}`, url: 'https://x', ozet: '1 Araştırma Görevlisi', son_basvuru: s.gun(kalan), kalan, hatirlatildi });
  const r = await calistir('Hatırlatma Mesajı', [i(1, 0), i(2, 2), i(3, 9), i(4, 1, true)], { Ayarlar: ayar() });
  const pazartesi = new Date(Date.now() + 3 * 3600e3).getUTCDay() === 1;
  assert.equal(r.length, pazartesi ? 2 : 1);
  assert.deepEqual(r[0].json.anahtarlar, ['rg:1', 'rg:2']);
  assert.match(r[0].json.mesaj, /Üniversite 1[\s\S]*bugün son gün[\s\S]*Üniversite 2[\s\S]*2 gün kaldı/);
  assert.equal((await calistir('Hatırlatma Mesajı', [oge({})], { Ayarlar: ayar() })).length, 0);
});

test('kaynak uyarısı üçüncü hatada bir kez gelir', async () => {
  const u = (n) => calistir('Kaynak Uyarısı', [oge({ source: 'Resmî Gazete', fail_count: n, last_error: '<404>' })]);
  assert.deepEqual([(await u(2)).length, (await u(3)).length, (await u(4)).length], [0, 1, 0]);
  assert.match((await u(3))[0].json.mesaj, /&lt;404&gt;/);
});
