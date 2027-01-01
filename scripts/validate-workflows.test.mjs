import test from 'node:test';
import assert from 'node:assert/strict';
import { denetle } from './validate-workflows.mjs';

const akis = (ek = {}) => ({
  nodes: [
    { id: '1', name: 'A', type: 'n8n-nodes-base.manualTrigger', parameters: {} },
    { id: '2', name: 'B', type: 'n8n-nodes-base.code', parameters: { jsCode: "return $('A').all();" } }],
  connections: { A: { main: [[{ node: 'B', type: 'main', index: 0 }]] } }, active: false, pinData: {}, ...ek,
});
const bul = (w, desen) => assert.ok(denetle(typeof w === 'string' ? w : JSON.stringify(w)).some((h) => desen.test(h)), String(desen));

test('sağlam akış geçer', () => assert.deepEqual(denetle(JSON.stringify(akis())), []));
test('bozuk yapı yakalanır', () => {
  bul('{', /geçersiz JSON/);
  bul(akis({ active: true }), /active/);
  bul(akis({ pinData: { A: [] } }), /pinData/);
  bul(akis({ connections: { A: { main: [[{ node: 'Yok', type: 'main', index: 0 }]] } } }), /olmayan düğüme/);
  const w = akis(); w.nodes[1].parameters.jsCode = 'return (';
  bul(w, /^B: /);
  w.nodes[1].parameters.jsCode = "return $('Silinmiş').all()";
  bul(w, /olmayan düğümü okuyor/);
});
test('kişisel bilgi sızıntısı yakalanır', () => {
  const w = akis(); w.nodes[1].credentials = { x: { id: 'a' } };
  bul(w, /credential/);
  bul(akis({ meta: { instanceId: 'abc' } }), /instance/);
  const t = akis(); t.nodes[1].parameters.chatId = '-100' + '1234567890';
  bul(t, /sohbet/);
});
