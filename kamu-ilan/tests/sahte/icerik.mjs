// Testlerin sahte kaynak sayfaları. Kurumlar ve ilanlar uydurmadır; yalnız işaretleme gerçek sitelere benzer.
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const gun = (fark) => new Date(Date.now() + 3 * 3600e3 + fark * 864e5).toISOString().slice(0, 10);
export const trTarih = (iso, yil = true) => { const [y, a, g] = iso.split('-'); return `${+g} ${AY[+a - 1]}${yil ? ' ' + y : ''}`; };
const kacir = (s) => s.replace(/[^\x00-\x7f]/g, (c) => `&#x${c.codePointAt(0).toString(16).toUpperCase()};`);

export const memurlarKart = ({ no, baslik, son, eklenme }) => `<article class="card"><span><img src="x.jpg" alt="${kacir(baslik)}"></span><div>
  <h3><a href="/ilan/${no}/ornek-ilan.html" title="${kacir(baslik)}">${kacir(baslik)}</a></h3>
  <p>${kacir(baslik)}.${son ? kacir(` Son başvuru tarihi ${trTarih(son)}`) : ''}</p>
  ${eklenme ? `<span>Eklenme : ${kacir(trTarih(eklenme))} 10:00</span>` : ''}</div></article>`;
export const memurlarListe = (ilanlar) => `<!DOCTYPE html><html><body><main>${ilanlar.map(memurlarKart).join('\n')}</main></body></html>`;

export const memurlarDetay = ({ metin, tablo, gorseller = [], kok = 'https://common.memurlar.net' }) => `<!DOCTYPE html><html><body><article><h1>x</h1>
<div class="my-5 rich-text-article" data-article-body data-name="detail"><p>${kacir(metin)}</p>
${tablo ? `<table>${tablo.map((s) => `<tr>${s.map((h) => `<td>${kacir(h)}</td>`).join('')}</tr>`).join('')}</table>` : ''}
${gorseller.map((g) => `<p><img src="${kok}/job/advert/documents/${g}"></p>`).join('')}</div>
<section><h4>Haberlerimizi Google'da Takip Edin</h4><p>MENU Bilgisayar M&#xFC;hendisi reklam metni</p></section></article></body></html>`;

export const rss = (ilanlar) => `<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>x</title>${ilanlar.map((i) => `
<item><link>https://kariyerkapisi.gov.tr/IlanDetay?i=${i.guid}</link><category>B Grubu Memur</category><title>${i.baslik}</title><pubDate>${new Date().toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;

export const sbbListe = (ilanlar) => `<html><body><ul>${ilanlar.map((i) => `<li><a href='ilanDetay.aspx?kod=${i.kod}' class='xx'><h5><span class='black'>${i.kurum}</span></br><span class='patrol'> ${i.baslik}</span></br><span class='h5date'>${trTarih(gun(-2), false)} - ${trTarih(i.son, false)}</span></h5></a></li>`).join('')}</ul></body></html>`;

export const osymSayfa = ({ duyurular = [], tablolar = [] }) => `<html><body>${'<a href="/SinavGrubu/Index/3">KPSS</a>'.repeat(600)}
${duyurular.map((d) => `<a href="${d.yol}">${d.baslik}</a>`).join('\n')}${tablolar.map((t) => `<a href="${t.url}">${t.baslik}</a>`).join('\n')}</body></html>`;

// Tek sayfalık, düz metinli en küçük PDF (yalnız ASCII)
export function pdf(satirlar) {
  const akis = `BT /F1 11 Tf 40 780 Td 14 TL ${satirlar.map((s) => `(${s.replace(/[()\\]/g, '\\$&')}) Tj T*`).join(' ')} ET`;
  const nesne = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${akis.length} >>\nstream\n${akis}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  let g = '%PDF-1.4\n';
  const yer = nesne.map((n, i) => { const y = g.length; g += `${i + 1} 0 obj\n${n}\nendobj\n`; return y; });
  const x = g.length;
  g += `xref\n0 6\n0000000000 65535 f \n${yer.map((y) => String(y).padStart(10, '0') + ' 00000 n \n').join('')}trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(g, 'latin1');
}
export const jpeg = (boy = 500) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(boy, 1)]);

export const yanit = (o = {}) => ({
  uygunluk: 'evet', gerekce: 'Bilgisayar Mühendisliği listede', kurum: 'Örnek Bakanlığı', istihdam: '4/B sözleşmeli',
  kadrolar: [{ unvan: 'Programcı', adet: 4, bolum: 'Bilgisayar Mühendisliği, Yazılım Mühendisliği', puan_turu: 'KPSSP3', taban_puan: 70, yer: 'Ankara' }],
  yas: '35 yaşını doldurmamış', cinsiyet: null, deneyim: '3 yıl', yetkinlik: 'Java, SQL', belge: null, yabanci_dil: null,
  sinav: 'Sözlü sınav', diger: null, basvuru_baslangic: null, basvuru_bitis: null, basvuru_yeri: 'e-Devlet', ...o,
});
