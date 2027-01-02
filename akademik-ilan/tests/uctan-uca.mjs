// n8n konteynerinde çalışır: sahte siteleri açar, akışı içe aktarır ve art arda turlar hâlinde yürütür.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import * as s from './sahte/icerik.mjs';
import { sertifika } from './sahte/sertifika.mjs';

// ---------------------------------------------------------------- sahte dünya
const SOHBET = '-1001234567890';
const BUGUN = s.gun(0), SON = s.gun(12);
const dolgu = Array(6).fill('Bu satir yalnizca uzunluk icin eklenmis uydurma metindir.');
const metinli = (...x) => s.metinPdf([...x, ...dolgu]);
const gazete = {
  1: { baslik: 'Örnek Ağ Üniversitesi Rektörlüğünden:', pdf: metinli('Bilgisayar Muhendisligi bolumune 1 Arastirma Gorevlisi alinacaktir', 'METIN-A', `Son basvuru tarihi: ${s.gun(1).split('-').reverse().join('.')}`) },
  2: { baslik: 'Örnek Bağ Üniversitesi Rektörlüğünden:', pdf: s.taramaPdf() },
  3: { baslik: 'Örnek Çağ Üniversitesi Rektörlüğünden:', pdf: s.taramaPdf({ tohum: 2 }) },
  4: { baslik: 'Örnek Dağ Üniversitesi Rektörlüğünden:', pdf: metinli('Bilgisayar Muhendisligi bolumune 1 Ogretim Gorevlisi alinacaktir') },
  5: { baslik: 'Örnek Elma Üniversitesi Rektörlüğünden:', pdf: metinli('Bilgisayar Muhendisligi bolumune 1 Profesor alinacaktir') },
  6: { baslik: 'Örnek Fıstık Belediye Başkanlığından:', pdf: metinli('ihale') },
  7: { baslik: 'Örnek Gül Üniversitesi Rektörlüğünden:', pdf: s.taramaPdf({ tohum: 4 }) },
};
const d = { acik: [1, 2, 3, 4, 5, 6], gazeteBozuk: false, aiHata: 'Örnek Çağ', tgHata: 'Örnek Dağ' };
const memurlar = [
  { no: 11, baslik: 'Örnek Ağ Üniversitesi Araştırma Görevlisi Alım İlanı', eklenme: BUGUN, son: SON }, // gazetede de var
  { no: 12, baslik: 'Örnek Mor Üniversitesi Öğretim Elemanı Alım İlanı', eklenme: BUGUN, son: SON },
];
const ogr = s.kadro({ unvan: 'Öğretim Görevlisi', bolum: 'Üçüncü Bölüm' }); // "üçüncü": n8n'in kodlama tahminini şaşırtan kelime
const aiYaniti = {
  'Örnek Ağ': s.yanit({ basvuru_bitis: s.gun(1) }), 'Örnek Bağ': s.yanit({ kadrolar: [s.kadro({ adet: 3 })] }),
  'Örnek Çağ': s.yanit(), 'Örnek Dağ': s.yanit({ kadrolar: [ogr] }), 'Örnek Mor': s.yanit(),
  'Örnek Gül': s.yanit({ kadrolar: [s.kadro({ sart: 'Bilgisayar Mühendisliği alanında doktora yapıyor olmak' })] }),
};
let mesajlar = [], aiIstek = [], siteIstek = 0;
const hatalar = [];
const sart = (kosul, ne) => { if (!kosul) hatalar.push(ne); };

function yanitla(istek, govde) {
  const u = new URL(istek.url, `https://${istek.headers.host}`);
  const json = (v, kod = 200) => ({ kod, tur: 'application/json', govde: JSON.stringify(v) });
  if (/resmigazete|memurlar/.test(u.hostname)) { siteIstek++; sart(istek.headers['user-agent'] === 'n8n', 'User-Agent yanlış: ' + istek.headers['user-agent']); }
  switch (u.hostname) {
    case 'www.resmigazete.gov.tr': {
      const m = u.pathname.match(/\/ilanlar\/eskiilanlar\/\d{4}\/\d\d\/(\d{8})-4(?:-(\d+))?\.(htm|pdf)$/);
      if (m?.[3] === 'pdf') return { tur: 'application/pdf', govde: gazete[m[2]].pdf };
      if (m?.[1] !== BUGUN.replace(/-/g, '')) return { kod: 404, govde: 'yok' }; // öteki günler gazete çıkmamış
      return { tur: 'text/html', govde: d.gazeteBozuk ? '<html>yeni tasarım</html>' : s.rgSayfa(BUGUN, d.acik.map((no) => ({ no, baslik: gazete[no].baslik }))) };
    }
    case 'www.memurlar.net':
      if (u.pathname.startsWith('/ilan/')) return { govde: s.memurlarDetay('Örnek Mor Üniversitesi Bilgisayar Mühendisliği bölümüne 1 Araştırma Görevlisi alacaktır. ' + dolgu.join(' ')) };
      return { govde: s.memurlarListe(u.searchParams.get('page') ? [] : memurlar) };
    case 'ollama.com': {
      sart(istek.headers.authorization === 'Bearer test-anahtari', 'Ollama isteğinde anahtar yok');
      const b = JSON.parse(govde), m = b.messages[1];
      aiIstek.push({ model: b.model, metin: m.content, gorsel: m.images?.length || 0 });
      if (d.aiHata && m.content.includes(d.aiHata)) return json({ error: 'sunucu meşgul' }, 503);
      const k = Object.keys(aiYaniti).find((a) => m.content.includes(a));
      sart(k, 'Yapay zekâya beklenmeyen ilan gitti: ' + m.content.slice(0, 120));
      return json({ message: { role: 'assistant', content: JSON.stringify(aiYaniti[k] || {}) } });
    }
    case 'api.telegram.org': {
      const b = JSON.parse(govde);
      if (d.tgHata && b.text.includes(d.tgHata)) return json({ ok: false, error_code: 502, description: 'Bad Gateway' }, 502);
      sart(String(b.chat_id) === SOHBET && b.parse_mode === 'HTML', 'Telegram isteği yanlış: ' + govde.slice(0, 200));
      mesajlar.push(b.text);
      return json({ ok: true, result: { message_id: mesajlar.length, chat: { id: +SOHBET }, text: b.text } });
    }
  }
  hatalar.push('beklenmeyen adres: ' + u.href);
  return { kod: 404, govde: '' };
}
const sunucu = https.createServer(sertifika(), (q, r) => {
  const p = [];
  q.on('data', (x) => p.push(x)).on('end', () => {
    let y;
    try { y = yanitla(q, Buffer.concat(p).toString()); } catch (e) { hatalar.push(`${q.headers.host}${q.url}: ${e.stack}`); y = { kod: 500, govde: '' }; }
    r.writeHead(y.kod || 200, { 'content-type': y.tur || 'text/html; charset=utf-8' });
    r.end(y.govde);
  });
});
await new Promise((t) => sunucu.listen(443, t));

// ---------------------------------------------------------------- n8n
const n8n = (...a) => new Promise((tamam, ret) => execFile('n8n', a, { maxBuffer: 64e6, timeout: 180e3 }, (e, cikti, hata) => (e ? ret(new Error(`n8n ${a[0]}: ${e.message}\n${(cikti + hata).slice(-4000)}`)) : tamam(cikti))));
const kimlikler = {
  postgres: { id: 'testPostgres0001', name: 'pg', type: 'postgres', data: { host: 'postgres', port: 5432, database: 'postgres', user: 'postgres', password: 'test', ssl: 'disable' } },
  telegram: { id: 'testTelegram0001', name: 'tg', type: 'telegramApi', data: { accessToken: '1:test', baseUrl: 'https://api.telegram.org' } },
  httpRequest: { id: 'testBaslik000001', name: 'ollama', type: 'httpHeaderAuth', data: { name: 'Authorization', value: 'Bearer test-anahtari' } },
};
const TETIKLER = { elle: 'Elle Çalıştır', zaman: 'Her 30 Dakikada', sabah: 'Her Sabah' };
const ham = fs.readFileSync(new URL('../akademik-ilan-takip.json', import.meta.url), 'utf8').replace("'TELEGRAM_SOHBET_KIMLIGI'", `'${SOHBET}'`);
const kimlik = (tetik, sifirla) => `akademik${tetik}${sifirla ? 'Sifir' : 'Normal'}`.padEnd(16, '0').slice(0, 16);
/** Komut satırı yalnız elle tetikleyiciden başlatır; sınanan tetikleyici adını koruyarak elle tetikleyiciye çevrilir */
function surum(tetik, sifirla) {
  const a = JSON.parse(sifirla ? ham.replace("elleCalistirinca: 'normal'", "elleCalistirinca: 'sifirla'") : ham);
  a.id = kimlik(tetik, sifirla);
  a.nodes = a.nodes.filter((n) => !Object.values(TETIKLER).includes(n.name) || n.name === TETIKLER[tetik]);
  for (const [k, ad] of Object.entries(TETIKLER)) if (k !== tetik) delete a.connections[ad];
  for (const n of a.nodes) {
    if (n.name === TETIKLER[tetik]) Object.assign(n, { type: 'n8n-nodes-base.manualTrigger', typeVersion: 1, parameters: {} });
    const k = kimlikler[n.type.split('.').pop()];
    if (k && (k.type !== 'httpHeaderAuth' || n.parameters.genericAuthType === 'httpHeaderAuth')) n.credentials = { [k.type]: { id: k.id, name: k.name } };
  }
  return a;
}
fs.writeFileSync('/tmp/kimlik.json', JSON.stringify(Object.values(kimlikler)));
fs.writeFileSync('/tmp/akis.json', JSON.stringify([surum('elle'), surum('zaman'), surum('sabah'), surum('elle', true), surum('zaman', true)]));
await n8n('import:credentials', '--input=/tmp/kimlik.json');
await n8n('import:workflow', '--input=/tmp/akis.json');

async function tur(ad, tetik, { mesaj, ai = 0, sifirla = false }) {
  mesajlar = []; aiIstek = []; siteIstek = 0;
  const bas = Date.now();
  await n8n('execute', `--id=${kimlik(tetik, sifirla)}`);
  console.log(`\n=== ${ad} (${((Date.now() - bas) / 1000).toFixed(0)} sn, ${aiIstek.length} yapay zekâ isteği, ${mesajlar.length} mesaj)`);
  for (const m of mesajlar) console.log(m.replace(/^/gm, '   '));
  assert.deepEqual(hatalar, [], 'sahte sunucu hata gördü');
  assert.equal(mesajlar.length, mesaj.length, 'mesaj sayısı');
  for (const p of mesaj) assert.ok(mesajlar.some((m) => p.every((x) => m.includes(x))), `beklenen mesaj yok: ${p}`);
  assert.equal(aiIstek.length, ai, 'yapay zekâ isteği sayısı');
}

// ---------------------------------------------------------------- senaryo
try {
  const A = ['🟢 <b>Örnek Ağ Üniversitesi', '1 Araştırma Görevlisi', 'Resmî Gazete'], B = ['🟢 <b>Örnek Bağ', '3 Araştırma Görevlisi'];
  const C = ['🟢 <b>Örnek Çağ'], D = ['🟡 <b>Örnek Dağ', '1 Öğretim Görevlisi', 'Üçüncü'], M = ['🟢 <b>Örnek Mor', 'memurlar.net'];
  await tur('1. İlk tur: açık ilanlar gelir; Ollama bir ilanda, Telegram bir ilanda hata verir', 'elle', { mesaj: [A, B, M], ai: 6 }); // Çağ iki kez denenir
  assert.ok(aiIstek.find((i) => i.metin.includes('Örnek Ağ')).metin.includes('METIN-A'), 'PDF metni yapay zekâya gitmedi');
  assert.equal(aiIstek.find((i) => i.metin.includes('Örnek Bağ')).gorsel, 1, 'taranmış sayfa görsel olarak gitmedi');
  const ilkModel = aiIstek[0].model;

  d.aiHata = d.tgHata = null;
  await tur('2. Hatalar düzelir: bekleyen iki ilan gider, Telegram bekleyeni yeniden incelenmez', 'zaman', { mesaj: [C, D], ai: 1 });
  assert.notEqual(aiIstek[0].model, ilkModel, 'ikinci denemede yedek model kullanılmadı');

  d.acik.push(7);
  await tur('3. Yeni ilan uygun değil: eskiler de tekrar gitmez', 'zaman', { mesaj: [], ai: 1 });

  const haftalik = new Date(Date.now() + 3 * 3600e3).getUTCDay() === 1 ? [['🗓', '5 ilan']] : [];
  await tur('4. Sabah: son günü yaklaşan ilan hatırlatılır, kaynaklar okunmaz', 'sabah', { mesaj: [['⏰', 'Örnek Ağ', '1 gün kaldı'], ...haftalik] });
  assert.equal(siteIstek, 0);
  await tur('5. Ertesi sabah: aynı ilan yeniden hatırlatılmaz', 'sabah', { mesaj: haftalik });

  await tur('6. Ayar "sifirla" kalsa bile zamanlanmış tur kayıtları silmez', 'zaman', { mesaj: [], sifirla: true });
  await tur('7. "sifirla" ile elle çalıştırınca her şey baştan gelir', 'elle', { mesaj: [A, B, C, D, M], ai: 6, sifirla: true });

  d.gazeteBozuk = true;
  await tur('8. Gazete okunamıyor (1)', 'zaman', { mesaj: [] });
  await tur('9. Gazete okunamıyor (2)', 'zaman', { mesaj: [] });
  await tur('10. Üçüncü turda tek uyarı gelir', 'zaman', { mesaj: [['⚠️', 'Resmî Gazete', '3 turdur']] });
  console.log('\nUçtan uca test geçti.');
  process.exit(0);
} catch (e) {
  console.error('\nBAŞARISIZ:', e.message, '\nyapay zekâ istekleri:', aiIstek.map((i) => i.metin.slice(0, 90)));
  process.exit(1);
}
