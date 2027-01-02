// Sahte HTTPS siteleri için çalışma anında üretilen, kendinden imzalı en küçük sertifika.
import { generateKeyPairSync, sign } from 'node:crypto';

const der = (etiket, ...p) => {
  const g = Buffer.concat(p);
  const u = g.length < 128 ? [g.length] : g.length < 256 ? [0x81, g.length] : [0x82, g.length >> 8, g.length & 255];
  return Buffer.concat([Buffer.from([etiket, ...u]), g]);
};
const dizi = (...p) => der(0x30, ...p);
const hex = (s) => Buffer.from(s, 'hex');

export function sertifika() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const ecdsaSha256 = dizi(der(6, hex('2a8648ce3d040302')));
  const ad = dizi(der(0x31, dizi(der(6, hex('550403')), der(0x0c, Buffer.from('sahte')))));
  const tarih = (gun) => der(0x17, Buffer.from(new Date(Date.now() + gun * 864e5).toISOString().replace(/\D/g, '').slice(2, 14) + 'Z'));
  const govde = dizi(der(2, hex('01')), ecdsaSha256, ad, dizi(tarih(-1), tarih(30)), ad, publicKey.export({ type: 'spki', format: 'der' }));
  const x = dizi(govde, ecdsaSha256, der(3, hex('00'), sign('sha256', govde, privateKey)));
  return {
    key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    cert: `-----BEGIN CERTIFICATE-----\n${x.toString('base64').match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE-----\n`,
  };
}
