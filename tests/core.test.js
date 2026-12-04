/* Pruebas financieras y de reglas de negocio · node tests/core.test.js */
const assert = require('assert');
['money', 'units', 'models', 'finance', 'ops', 'theme', 'store'].forEach((m) => require('../core/' + m + '.js'));
const { money: M, units: U, models: Mo, finance: F, ops: O, theme: T, store: S } = globalThis.DB;
let n = 0, fail = 0;
const t = (name, fn) => { n++; try { fn(); console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', e.message); } };
const base = () => { const s = Mo.emptyState(); s.settings.roundingStep = 0; return s; };

console.log('Dinero y unidades');
t('redondeo mitad alejándose de cero', () => { assert.strictEqual(M.round(0.5), 1); assert.strictEqual(M.round(-0.5), -1); assert.strictEqual(M.round(1.4999), 1); });
t('pesos ↔ centavos', () => { assert.strictEqual(M.fromPesos('1,234.56'), 123456); assert.strictEqual(M.fromPesos(0.1 + 0.2), 30); });
t('kg → g', () => assert.strictEqual(U.convert(1, 'kg', 'g').value, 1000));
t('taza → ml y docena → pz', () => { assert.strictEqual(U.convert(2, 'taza', 'ml').value, 480); assert.strictEqual(U.convert(1, 'docena', 'pz').value, 12); });
t('volumen → peso sin densidad es error', () => assert.strictEqual(U.convert(1, 'taza', 'g', { name: 'Harina' }).ok, false));
t('volumen → peso con densidad', () => assert.strictEqual(U.convert(100, 'ml', 'g', { density: 1.03 }).value.toFixed(1), '103.0'));

console.log('Insumos');
t('1 kg de harina a $40, uso 250 g = $10 antes de merma', () => {
  const ing = { ...Mo.newIngredient(), name: 'Harina', price: 4000, qty: 1, unit: 'kg', waste: 0 };
  assert.strictEqual(F.ingredientLine(ing, 250, 'g').cost, 1000);
});
t('merma 20% eleva el costo efectivo a $12.50', () => {
  const ing = { ...Mo.newIngredient(), name: 'Harina', price: 4000, qty: 1, unit: 'kg', waste: 20 };
  assert.strictEqual(F.ingredientLine(ing, 250, 'g').costWithWaste, 1250);
});

console.log('Precios');
t('costo $400 con margen 30% → $571.43 (no $520)', () => assert.strictEqual(F.priceFromMargin(40000, 30).value, 57143));
t('recargo 30% sobre $400 → $520', () => assert.strictEqual(F.priceFromMarkup(40000, 30).value, 52000));
t('margen + comisión ≥ 100% es inválido', () => assert.strictEqual(F.priceFromMargin(40000, 97, 3).ok, false));
t('comisión 3.5% incorporada: el margen resultante es exactamente 30%', () => {
  const p = F.priceFromMargin(40000, 30, 3.5).value; const a = F.analyzePrice(p, 40000, 3.5);
  assert.ok(Math.abs(a.margin - 30) < 0.01, a.margin);
});
t('conversión margen ↔ recargo', () => { assert.ok(Math.abs(F.marginToMarkup(30) - 42.857) < 0.01); assert.ok(Math.abs(F.markupToMargin(42.857) - 30) < 0.01); });

console.log('Costos fijos');
t('$3,000 mensuales / 60 pedidos = $50 por pedido', () => {
  const s = base(); s.fixedCosts = [{ ...Mo.newFixed(), amount: 300000, period: 'mensual' }];
  assert.strictEqual(F.allocateFixed(s, { orders: 1 }), 5000);
});
t('periodicidad anual y semanal normalizadas a mes', () => {
  const s = base(); s.fixedCosts = [{ ...Mo.newFixed(), amount: 120000, period: 'anual' }, { ...Mo.newFixed(), amount: 1200, period: 'semanal' }];
  assert.strictEqual(F.monthlyFixed(s).total, 10000 + 5200);
});
t('depreciación lineal (12,000 − 2,000)/6 años', () => assert.strictEqual(F.depreciation(1200000, 200000, 6).monthly, 13889));
t('división entre cero en asignación no rompe', () => { const s = base(); s.settings.fixedAllocation.expectedOrders = 0; s.fixedCosts = [{ ...Mo.newFixed(), amount: 1000 }]; assert.strictEqual(F.allocateFixed(s, { orders: 1 }), 0); });

console.log('Recetas');
const demo = () => { const s = Mo.emptyState(); S.loadDemo(s); return s; };
t('escalado: cupcakes de 12 a 30 multiplica ingredientes ×2.5', () => {
  const s = demo(); const r = s.recipes.find((x) => x.id === 'd_r_cupcakes');
  const c12 = F.recipeCost(s, r, 1), c30 = F.recipeCost(s, r, 30 / 12);
  assert.ok(Math.abs(c30.needs.d_harina / c12.needs.d_harina - 2.5) < 1e-9);
});
t('subrecetas: costo del pastel = suma de componentes (sin duplicar)', () => {
  const s = demo(); const r = s.recipes.find((x) => x.id === 'd_r_pastel'); const c = F.recipeCost(s, r, 1);
  const parts = c.subs.reduce((a, x) => a + x.ingredients, 0) + c.lines.reduce((a, x) => a + x.costWithWaste, 0);
  assert.strictEqual(c.ingredients, parts);
});
t('referencias circulares se detectan', () => {
  const s = demo(); assert.strictEqual(F.wouldCycle(s, 'd_r_bizcocho', 'd_r_pastel'), true); assert.strictEqual(F.wouldCycle(s, 'd_r_pastel', 'd_r_ganache'), false);
  s.recipes.find((x) => x.id === 'd_r_bizcocho').items.push({ type: 'rec', refId: 'd_r_pastel', qty: 1 });
  assert.ok(/circular/i.test(F.recipeCost(s, s.recipes.find((x) => x.id === 'd_r_pastel')).error));
});
t('costo total = variables + mano de obra + fijos', () => {
  const s = demo(); const sm = F.recipeSummary(s, s.recipes.find((x) => x.id === 'd_r_pastel'));
  assert.strictEqual(sm.total, sm.ingredients + sm.variable + sm.labor + sm.fixed);
});

console.log('Cotizaciones y pedidos');
t('subtotal, descuento, envío, IVA trasladado, anticipo y saldo', () => {
  const d = { ...Mo.newDeal(Mo.defaultSettings()), applyTax: true, taxRate: 16, depositPct: 50, commissionPct: 0 };
  d.items = [{ ...Mo.newItem(), qty: 2, unitPrice: 50000, cost: { ingredients: 20000, variable: 5000, labor: 20000, laborMinutes: 200 } }];
  d.discount = { type: 'pct', value: 10 }; d.shipping = 10000; d.fixedCost = 5000;
  const x = F.dealTotals(d);
  assert.strictEqual(x.subtotal, 100000); assert.strictEqual(x.discount, 10000); assert.strictEqual(x.net, 100000);
  assert.strictEqual(x.tax, 16000); assert.strictEqual(x.total, 116000); assert.strictEqual(x.deposit, 58000);
  assert.strictEqual(x.profit, 100000 - 50000); // el IVA no es ganancia
});
t('cambiar el precio de un ingrediente NO altera una cotización emitida', () => {
  const s = demo(); const q = s.quotes.find((x) => x.status === 'pendiente'); const before = F.dealTotals(q).totalCost;
  s.ingredients.forEach((i) => (i.price *= 3));
  assert.strictEqual(F.dealTotals(q).totalCost, before);
  const fresh = JSON.parse(JSON.stringify(q)); F.snapshotDeal(s, fresh);
  assert.ok(F.dealTotals(fresh).totalCost > before, 'la receta sí debe recalcularse');
});
t('pagos, devoluciones y saldo', () => {
  const o = { ...Mo.newDeal(Mo.defaultSettings()), status: 'confirmado', items: [{ qty: 1, unitPrice: 100000, cost: null }], payments: [{ amount: 50000, type: 'anticipo' }, { amount: 10000, type: 'devolucion' }] };
  assert.strictEqual(F.paid(o), 40000); assert.strictEqual(F.orderBalance(o), 60000);
});
t('alerta cuando el descuento provoca pérdidas', () => {
  const s = base(); const d = { ...Mo.newDeal(s.settings), items: [{ ...Mo.newItem(), qty: 1, unitPrice: 50000, cost: { ingredients: 30000, variable: 0, labor: 10000, laborMinutes: 60 } }], discount: { type: 'pct', value: 30 } };
  assert.ok(F.dealAlerts(s, d).some((a) => /descuento provoca/.test(a.text)));
});

console.log('Consolidados');
t('cotización y pedido derivado no se cuentan como dos ventas', () => {
  const s = demo(); const r = F.periodRange('historico'); const c = F.consolidate(s, r);
  const sum = s.orders.filter((o) => Mo.CONFIRMED_ORDER.includes(o.status)).reduce((a, o) => a + F.orderResult(s, o).final.net, 0);
  assert.strictEqual(c.sales, sum);
});
t('modo «fijos reales» no suma también los asignados', () => {
  const s = demo(); const r = F.periodRange('historico'); const a = F.consolidate(s, r, 'asignados'), b = F.consolidate(s, r, 'reales');
  assert.strictEqual(a.profit + a.fixed - b.fixed, b.profit);
});
t('los anticipos son efectivo, no ganancia', () => {
  const s = demo(); const r = F.periodRange('historico'); const cf = F.cashFlow(s, r); const c = F.consolidate(s, r);
  assert.ok(cf.deposits > 0); assert.notStrictEqual(cf.inflow, c.profit);
});
t('distribución: ventas = insumos + otros + mano de obra + fijos + mermas + ganancia', () => {
  const s = demo(); const c = F.consolidate(s, F.periodRange('historico'));
  assert.strictEqual(c.sales, c.ingredients + c.variable + c.labor + c.fixed + c.mermas + c.otherLosses + c.profit);
});

console.log('Inventario');
t('consumo de un pedido se descuenta una sola vez', () => {
  const s = demo(); const o = s.orders.find((x) => x.status === 'preparacion'); const h0 = s.ingredients.find((i) => i.id === 'd_harina').stock;
  assert.ok(O.consumeOrder(s, o).ok); const h1 = s.ingredients.find((i) => i.id === 'd_harina').stock;
  assert.strictEqual(O.consumeOrder(s, o).ok, false); assert.strictEqual(s.ingredients.find((i) => i.id === 'd_harina').stock, h1); assert.ok(h1 < h0);
});
t('lista de compras agrupa insumos repetidos', () => {
  const s = demo(); const l = O.shoppingList(s, 30); const ids = l.rows.map((r) => r.ing.id); assert.strictEqual(ids.length, new Set(ids).size);
});

console.log('Temas y contraste');
t('contraste blanco/negro = 21:1', () => assert.strictEqual(Math.round(T.contrast('#FFFFFF', '#000000')), 21));
t('15 temas con variantes clara y oscura', () => { const p = T.presets(); assert.strictEqual(p.length, 15); p.forEach((x) => assert.ok(x.light.bg && x.dark.bg)); });
t('optimizar contraste deja todos los pares en norma', () => {
  T.presets().forEach((p) => ['light', 'dark'].forEach((m) => { const o = T.optimize(p[m]); const bad = T.audit(o).filter((a) => !a.ok); assert.strictEqual(bad.length, 0, p.name + ' ' + m + ': ' + bad.map((b) => b.desc).join(', ')); }));
});
t('importación de tema inválido se rechaza', () => { assert.strictEqual(T.validateImport({ app: 'x' }).ok, false); const p = T.presets()[0]; assert.ok(T.validateImport(T.exportTheme(p)).ok); });

console.log('Respaldo y demostración');
t('respaldo → restauración conserva todo', () => { const s = demo(); const v = S.validateBackup(S.exportBackup(s)); assert.ok(v.ok); assert.strictEqual(v.state.recipes.length, s.recipes.length); });
t('eliminar demo no toca datos reales', () => {
  const s = demo(); s.clients.push({ ...Mo.newClient(), name: 'Real' }); S.removeDemo(s);
  assert.strictEqual(s.clients.length, 1); assert.strictEqual(s.orders.length, 0); assert.strictEqual(s.recipes.length, 0);
});

console.log(`\n${n - fail}/${n} pruebas aprobadas`);
process.exit(fail ? 1 : 0);
