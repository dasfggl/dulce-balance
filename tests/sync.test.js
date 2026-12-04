/* Pruebas de la lógica de sincronización · node tests/sync.test.js */
const assert = require('assert');
['money', 'units', 'models', 'finance', 'ops', 'theme', 'store', 'syncmodel'].forEach((m) => require('../core/' + m + '.js'));
const { models: Mo, store: S, syncmodel: SM } = globalThis.DB;
let n = 0, fail = 0;
const t = (name, fn) => { n++; try { fn(); console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', e.stack); } };
const clone = (x) => JSON.parse(JSON.stringify(x));
const baseOf = (docs) => Object.fromEntries(Object.entries(docs).map(([k, d]) => [k, SM.hash(d.v)]));
const demo = () => { const s = Mo.emptyState(); S.loadDemo(s); return s; };
// Simula: estado → docs → reconstrucción a partir de estado vacío
const rebuild = (docs) => { const s = {}; SM.apply(s, docs); return s; };

console.log('Sincronización');
t('estado → documentos → estado conserva todo', () => {
  const s = demo(); const r = rebuild(SM.toDocs(s));
  assert.deepStrictEqual(r, JSON.parse(JSON.stringify(s)));
});
t('listas vacías se conservan como listas', () => {
  const s = Mo.emptyState(); const r = rebuild(SM.toDocs(s));
  assert.ok(Array.isArray(r.recipes) && r.recipes.length === 0);
});
t('primera vez: la nube gana en configuración y se suben los registros locales nuevos', () => {
  const cloud = demo(); cloud.settings.business.name = 'Pastelería Nube';
  const local = Mo.emptyState(); local.settings.business.name = 'Local';
  const c = Mo.newClient(); c.name = 'Ana'; local.clients.push(c);
  const r = SM.reconcile(SM.toDocs(local), SM.toDocs(cloud), {});
  SM.apply(local, r.toLocal);
  assert.strictEqual(local.settings.business.name, 'Pastelería Nube');
  assert.ok(r.toPush.includes('clients~' + c.id));
  assert.ok(!r.toPush.includes('settings'));
  assert.strictEqual(r.toDelete.length, 0);
  assert.strictEqual(local.recipes.length, cloud.recipes.length);
  assert.ok(local.clients.some((x) => x.id === c.id));
});
t('cambio sólo local se sube; cambio sólo remoto se baja', () => {
  const s = demo(); const docs = SM.toDocs(s); const base = baseOf(docs);
  const local = clone(s), remote = clone(s);
  local.recipes[0].name = 'Local cambió'; remote.recipes[1].name = 'Remoto cambió';
  const r = SM.reconcile(SM.toDocs(local), SM.toDocs(remote), base);
  assert.deepStrictEqual(r.toPush, ['recipes~' + s.recipes[0].id]);
  SM.apply(local, r.toLocal);
  assert.strictEqual(local.recipes[1].name, 'Remoto cambió');
  assert.strictEqual(local.recipes[0].name, 'Local cambió');
});
t('borrado en otro dispositivo se borra aquí; borrado aquí se borra en la nube', () => {
  const s = demo(); const base = baseOf(SM.toDocs(s));
  const local = clone(s), remote = clone(s);
  const goneRemote = remote.clients.shift(); const goneLocal = local.recipes.pop();
  const r = SM.reconcile(SM.toDocs(local), SM.toDocs(remote), base);
  assert.ok(r.toDelete.includes('recipes~' + goneLocal.id));
  SM.apply(local, r.toLocal);
  assert.ok(!local.clients.some((x) => x.id === goneRemote.id));
});
t('sin cambios no hay nada que hacer', () => {
  const s = demo(); const d = SM.toDocs(s);
  const r = SM.reconcile(d, clone(d), baseOf(d));
  assert.deepStrictEqual([Object.keys(r.toLocal).length, r.toPush.length, r.toDelete.length], [0, 0, 0]);
});
t('diff detecta altas, cambios y bajas', () => {
  const s = demo(); const a = SM.toDocs(s); const s2 = clone(s);
  s2.recipes[0].name = 'x'; const rm = s2.clients.pop(); const c = Mo.newClient(); s2.clients.push(c);
  const d = SM.diff(a, SM.toDocs(s2));
  assert.ok(d.put.includes('recipes~' + s.recipes[0].id) && d.put.includes('clients~' + c.id) && d.del.includes('clients~' + rm.id));
});
t('los registros nuevos remotos respetan el orden aproximado', () => {
  const s = demo(); const local = clone(s); const removed = local.recipes.splice(1, 1)[0];
  SM.apply(local, { ['recipes~' + removed.id]: SM.toDocs(s)['recipes~' + removed.id] });
  assert.strictEqual(local.recipes[1].id, removed.id);
});
console.log('\n' + (n - fail) + '/' + n + ' pruebas aprobadas');
process.exit(fail ? 1 : 0);
