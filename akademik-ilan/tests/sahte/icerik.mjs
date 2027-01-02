// Testlerin sahte kaynakları. Üniversiteler ve kadrolar uydurmadır; yalnız dosya yapıları gerçeklerine benzer.
import zlib from 'node:zlib';

const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const gun = (fark) => new Date(Date.now() + 3 * 3600e3 + fark * 864e5).toISOString().slice(0, 10);
export const trTarih = (iso) => { const [y, a, g] = iso.split('-'); return `${+g} ${AY[+a - 1]} ${y}`; };
const kacir = (s) => s.replace(/[^\x00-\x7f]/g, (c) => `&#x${c.codePointAt(0).toString(16).toUpperCase()};`);
const TR = { Ğ: 0xd0, İ: 0xdd, Ş: 0xde, ğ: 0xf0, ı: 0xfd, ş: 0xfe };
export const win1254 = (s) => Buffer.from([...s].map((c) => TR[c] ?? c.charCodeAt(0)));

/** Resmî Gazete "Çeşitli İlanlar" sayfası: Word çıktısı, windows-1254 */
export const rgSayfa = (tarih, ilanlar) => win1254(`<html><head><meta http-equiv=Content-Type content="text/html; charset=windows-1254"></head><body>
<p>ÇEŞİTLİ İLÂNLAR</p>${ilanlar.map(({ no, baslik, bolunmus }) => {
  const u = `${tarih.replace(/-/g, '')}-4-${no}.pdf`;
  return bolunmus ? `<p><a href="${u}">${baslik.slice(0, 9)}</a><a href="${u}">${baslik.slice(9)}</a></p>` : `<p><a\nhref="${u}"><span>${baslik}</span></a></p>`;
}).join('\n')}</body></html>`);

export const memurlarListe = (ilanlar) => `<!DOCTYPE html><html><body><main>${ilanlar.map(({ no, baslik, son, eklenme }) => `<article class="card"><div>
  <h3><a href="/ilan/${no}/ornek-ilan.html" title="x">${kacir(baslik)}</a></h3>
  <p>x.${son ? kacir(` Son başvuru tarihi ${trTarih(son)}`) : ''}</p>${eklenme ? `<span>Eklenme : ${kacir(trTarih(eklenme))} 10:00</span>` : ''}</div></article>`).join('\n')}</main></body></html>`;
export const memurlarDetay = (metin, ekler = []) => `<!DOCTYPE html><html><body><article><h1>x</h1><div data-article-body data-name="detail"><p>${kacir(metin)}</p>
${ekler.map((e) => `<p><a href="${e}">ek</a></p>`).join('')}</div><section><h4>Haberlerimizi Google'da Takip Edin</h4><p>MENU Ara&#x15F;t&#x131;rma G&#xF6;revlisi reklam metni</p></section></article></body></html>`;

// Nesneleri numarasıyla yazar; sıkıştırılmış nesne akışı (ObjStm) ve xref akışı kullanır, gerçek dosyalar gibi
function pdfYaz(nesneler, sakli = {}) {
  const say = Math.max(...Object.keys(nesneler).map(Number), ...Object.keys(sakli).map(Number)) + 2;
  const akisNo = say - 1, xrefNo = say;
  const yer = {}, parca = [Buffer.from('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  let uz = parca[0].length;
  const ekle = (no, b) => { yer[no] = uz; const t = Buffer.concat([Buffer.from(`${no} 0 obj\n`), b, Buffer.from('\nendobj\n')]); parca.push(t); uz += t.length; };
  for (const [no, v] of Object.entries(nesneler)) ekle(no, Buffer.isBuffer(v) ? v : Buffer.from(v, 'latin1'));
  const ad = Object.keys(sakli);
  let kay = 0; const bas = ad.map((no) => { const y = `${no} ${kay}`; kay += sakli[no].length + 1; return y; }).join(' ') + ' ';
  ekle(akisNo, akis(`/Type/ObjStm/N ${ad.length}/First ${bas.length}`, Buffer.from(bas + ad.map((no) => sakli[no]).join(' '), 'latin1')));
  const x = Buffer.alloc((xrefNo + 1) * 6);
  for (let i = 1; i <= xrefNo; i++) {
    const s = ad.indexOf(String(i));
    if (s >= 0) { x[i * 6] = 2; x.writeUIntBE(akisNo, i * 6 + 1, 3); x.writeUInt16BE(s, i * 6 + 4); } else if (yer[i] || i === xrefNo) { x[i * 6] = 1; x.writeUIntBE(yer[i] ?? uz, i * 6 + 1, 3); }
  }
  const xb = uz;
  parca.push(Buffer.from(`${xrefNo} 0 obj\n`), akis(`/Type/XRef/Size ${xrefNo + 1}/W[1 3 2]/Root 1 0 R`, x), Buffer.from(`\nendobj\nstartxref\n${xb}\n%%EOF`));
  return Buffer.concat(parca);
}
const akis = (baslik, v) => { const z = zlib.deflateSync(v); return Buffer.concat([Buffer.from(`<<${baslik}/Filter/FlateDecode/Length ${z.length}>>\nstream\n`, 'latin1'), z, Buffer.from('\nendstream')]); };

/** Metni seçilebilen tek sayfalık PDF (ASCII) */
export const metinPdf = (satirlar) => pdfYaz({
  1: '<</Type/Catalog/Pages 2 0 R>>', 2: '<</Type/Pages/Kids[3 0 R]/Count 1>>',
  3: '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
  4: akis('', Buffer.from(`BT /F1 11 Tf 40 780 Td 14 TL ${satirlar.map((s) => `(${s.replace(/[()\\]/g, '\\$&')}) Tj T*`).join(' ')} ET`)),
  5: '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
}, { 6: 'null' });

/**
 * Gazetedeki taranmış ilanlar gibi: yatay tablo sayfada yan durur, iki şeride bölünmüştür, şeritler dosyada ters
 * sırada yazılıdır ve renkleri paletten okunur. Düzgün çözülünce 600x400'lük sayfada sol üst çeyrek siyahtır.
 */
export function taramaPdf({ ccitt = false, tohum = 1 } = {}) {
  const EN = 400, BOY = 300; // her şerit; birleşince 400x600, döndürülünce 600x400
  const serit = (ust) => {
    const v = Buffer.alloc(EN * BOY, 7); // 7: paletteki beyaz
    // Saat yönünde 90 derece dönünce sol üste gelecek köşe, dik hâlde sol alttır
    if (!ust) for (let y = 0; y < BOY; y++) v.fill(3, y * EN, y * EN + EN / 2); // 3: paletteki siyah
    v[0] = tohum & 7;
    return v;
  };
  const gorsel = (v) => (ccitt
    ? Buffer.concat([Buffer.from(`<</Type/XObject/Subtype/Image/Width 1700/Height 1100/BitsPerComponent 1/ColorSpace/DeviceGray/Filter/CCITTFaxDecode/Length 20>>\nstream\n`), Buffer.alloc(20, tohum), Buffer.from('\nendstream')])
    : akis(`/Type/XObject/Subtype/Image/Width ${EN}/Height ${BOY}/BitsPerComponent 8/ColorSpace 9 0 R`, v));
  const cm = Buffer.from(`q 400 0 0 300 50 350 cm /Im0 Do Q\nq 400 0 0 300 50 50 cm /Im1 Do Q`);
  return pdfYaz({ 1: '<</Type/Catalog/Pages 2 0 R>>', 5: gorsel(serit(false)), 6: gorsel(serit(true)), 7: akis('', cm) }, {
    2: '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    3: '<</Type/Page/Parent 2 0 R/MediaBox[0 0 500 700]/Rotate 90/Contents 7 0 R/Resources 4 0 R>>',
    4: '<</XObject<</Im0 6 0 R/Im1 5 0 R>>>>',
    9: `[/Indexed/DeviceRGB 7<${'ffffff'.repeat(3)}000000${'ffffff'.repeat(4)}>]`,
  });
}

/** 4 bitlik gri PNG'yi açar: { en, boy, nokta(x, y) } (0 siyah, 15 beyaz) */
export function pngAc(b) {
  const en = b.readUInt32BE(16), boy = b.readUInt32BE(20), sb = (en + 1) >> 1;
  const v = zlib.inflateSync(b.subarray(41, 41 + b.readUInt32BE(33)));
  return { en, boy, nokta: (x, y) => { const q = v[y * (sb + 1) + 1 + (x >> 1)]; return x & 1 ? q & 15 : q >> 4; } };
}

export const kadro = (o = {}) => ({
  unvan: 'Araştırma Görevlisi', birim: 'Mühendislik Fakültesi', bolum: 'Bilgisayar Mühendisliği', adet: 1, ales_turu: 'SAY', ales: 70, dil: 50,
  sart: 'Bilgisayar Mühendisliği lisans mezunu olup aynı alanda tezli yüksek lisans yapıyor olmak.', kisa: 'Bilgisayar müh. mezunu, yüksek lisans öğrencisi', ogrenim: 'yl_ogrenci', deneyim: null, son_basvuru: null, ...o,
});
export const yanit = (o = {}) => ({
  kadrolar: [kadro()], sonuc: 'var', gerekce: 'Bir kadro var', yas: null, basvuru_baslangic: null, basvuru_bitis: null, sure_gun: 15,
  giris_sinavi: null, basvuru_yolu: 'Online', basvuru_adresi: null, ...o,
});
