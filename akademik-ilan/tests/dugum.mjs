// Code düğümlerindeki kodu akış dosyasından alıp n8n olmadan çalıştırır.
// Böylece testler ayrı bir kopyayı değil, yayınlanan kodun kendisini sınar.
import fs from 'node:fs';

const akis = JSON.parse(fs.readFileSync(new URL('../akademik-ilan-takip.json', import.meta.url), 'utf8'));
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const sar = (ogeler) => ({ all: () => ogeler, first: () => ogeler[0] });

export const oge = (json, dosya) => (dosya ? { json, binary: { data: {} }, dosya } : { json });
/** HTTP düğümlerinin dosya olarak döndürdüğü metin yanıtı */
export const yanitOge = (metin, json = {}) => oge(json, Buffer.from(metin));
export const kod = (ad) => {
  const d = akis.nodes.find((n) => n.name === ad);
  if (!d?.parameters?.jsCode) throw new Error(`"${ad}" adlı Code düğümü yok`);
  return d.parameters.jsCode;
};

/** @param {string} ad düğüm adı  @param {object[]} girdi öğeler  @param {Record<string, object[]>} digerleri $('Ad') ile okunan düğümler */
export async function calistir(ad, girdi = [], digerleri = {}) {
  const $ = (isim) => {
    if (!digerleri[isim]) throw new Error(`Testte "${isim}" düğümünün çıktısı verilmedi`);
    return sar(digerleri[isim]);
  };
  const baglam = { helpers: { getBinaryDataBuffer: async (i) => girdi[i].dosya } };
  const govde = kod(ad).replace('TELEGRAM_SOHBET_KIMLIGI', '-100');
  // n8n'in Code düğümünde bulunmayan nesneler burada da yoktur
  return new AsyncFunction('$', '$input', 'URL', 'fetch', 'process', 'zlib', govde).call(baglam, $, sar(girdi));
}
