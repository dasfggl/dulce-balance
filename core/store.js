/* Dulce Balance · core/store.js
 * Persistencia local (IndexedDB con respaldo en localStorage), respaldo y
 * restauración completos, y datos de demostración (todos marcados demo:true).
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const Mo = DB.models || require('./models.js');
  const F = DB.finance || require('./finance.js');
  const M = DB.money || require('./money.js');
  const S = {};
  const KEY = 'dulce-balance.v1';

  /* ---------- Persistencia ---------- */
  function idb() {
    return new Promise((res, rej) => {
      try {
        const r = indexedDB.open('dulce-balance', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      } catch (e) { rej(e); }
    });
  }
  S.backend = 'memoria';
  S.load = async () => {
    try {
      const db = await idb();
      const v = await new Promise((res, rej) => { const t = db.transaction('kv').objectStore('kv').get(KEY); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); });
      S.backend = 'IndexedDB';
      if (v) return S.migrate(JSON.parse(v));
    } catch (e) { /* sigue con localStorage */ }
    try {
      const v = localStorage.getItem(KEY);
      if (S.backend === 'memoria') S.backend = 'localStorage';
      if (v) return S.migrate(JSON.parse(v));
    } catch (e) { /* sin almacenamiento */ }
    return null;
  };
  let timer = null, lastErr = null;
  S.save = (state) => new Promise((resolve) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const json = JSON.stringify(state);
      let ok = false;
      if (S.backend === 'IndexedDB') {
        try { const db = await idb(); await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(json, KEY); t.oncomplete = res; t.onerror = () => rej(t.error); }); ok = true; } catch (e) { lastErr = e; }
      }
      if (!ok) { try { localStorage.setItem(KEY, json); ok = true; if (S.backend === 'memoria') S.backend = 'localStorage'; } catch (e) { lastErr = e; } }
      resolve({ ok, error: ok ? null : String(lastErr) });
    }, 250);
  });
  S.clear = async () => {
    try { const db = await idb(); await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(KEY); t.oncomplete = res; t.onerror = res; }); } catch (e) {}
    try { localStorage.removeItem(KEY); } catch (e) {}
  };
  S.migrate = (s) => {
    const base = Mo.emptyState();
    for (const k in base) if (s[k] === undefined) s[k] = base[k];
    s.settings = { ...base.settings, ...s.settings, business: { ...base.settings.business, ...(s.settings || {}).business }, fixedAllocation: { ...base.settings.fixedAllocation, ...(s.settings || {}).fixedAllocation }, capacity: { ...base.settings.capacity, ...(s.settings || {}).capacity } };
    s.pdf = { ...base.pdf, ...s.pdf };
    return s;
  };

  /* ---------- Respaldo ---------- */
  S.exportBackup = (state) => JSON.stringify({ app: 'dulce-balance-backup', version: 1, exportedAt: new Date().toISOString(), state }, null, 0);
  S.validateBackup = (text) => {
    let o; try { o = JSON.parse(text); } catch (e) { return { ok: false, error: 'El archivo no es JSON válido.' }; }
    if (!o || o.app !== 'dulce-balance-backup' || !o.state) return { ok: false, error: 'El archivo no es un respaldo de Dulce Balance.' };
    const req = ['ingredients', 'recipes', 'quotes', 'orders', 'settings'];
    for (const k of req) if (!o.state[k]) return { ok: false, error: `El respaldo está incompleto (falta «${k}»).` };
    return { ok: true, state: S.migrate(o.state), exportedAt: o.exportedAt };
  };

  /* ---------- Demostración ---------- */
  S.removeDemo = (state) => {
    const arrays = ['ingredients', 'recipes', 'clients', 'suppliers', 'supplierPrices', 'fixedCosts', 'equipment', 'quotes', 'orders', 'activities', 'invMoves', 'expenses'];
    const demoOrders = new Set(state.orders.filter((o) => o.demo).map((o) => o.id));
    for (const k of arrays) state[k] = (state[k] || []).filter((x) => !x.demo && !(x.orderId && demoOrders.has(x.orderId)));
    // recetas reales que usaban insumos/subrecetas ficticias conservan el renglón pero marcan aviso
    state.settings.demoLoaded = false;
    return state;
  };
  S.hasDemo = (state) => ['ingredients', 'recipes', 'quotes', 'orders'].some((k) => (state[k] || []).some((x) => x.demo));

  S.loadDemo = (state) => {
    const T = Mo.today();
    const D = (n) => Mo.addDays(T, n);
    const d = (x) => ({ ...x, demo: true });
    const ing = (id, name, category, price, qty, unit, stock, extra = {}) => d({ ...Mo.newIngredient(), id, name, category, price: price * 100, qty, unit, stock, priceUpdated: D(-12), priceHistory: [{ date: D(-75), price: Math.round(price * 92), qty, unit }, { date: D(-12), price: price * 100, qty, unit }], ...extra });
    const I = [
      ing('d_harina', 'Harina de trigo', 'Harinas', 40, 1, 'kg', 4000, { minStock: 2000, waste: 2, brand: 'Selecta', supplierId: 'd_sup1' }),
      ing('d_azucar', 'Azúcar estándar', 'Endulzantes', 32, 1, 'kg', 3000, { minStock: 1000, supplierId: 'd_sup1' }),
      ing('d_glass', 'Azúcar glass', 'Endulzantes', 38, 1, 'kg', 1200, { minStock: 500 }),
      ing('d_mantequilla', 'Mantequilla sin sal', 'Lácteos', 190, 1, 'kg', 900, { minStock: 1000, expiry: D(25), supplierId: 'd_sup2' }),
      ing('d_huevo', 'Huevo', 'Otros ingredientes', 78, 30, 'pz', 36, { minStock: 24, gramsPerPiece: 55, expiry: D(12) }),
      ing('d_leche', 'Leche entera', 'Lácteos', 28, 1, 'l', 2000, { density: 1.03, expiry: D(5) }),
      ing('d_cocoa', 'Cocoa alcalina', 'Chocolates', 160, 1, 'kg', 600, { minStock: 300 }),
      ing('d_choco', 'Chocolate semiamargo 55%', 'Chocolates', 280, 1, 'kg', 700, { minStock: 500, supplierId: 'd_sup2' }),
      ing('d_crema', 'Crema para batir', 'Lácteos', 65, 1, 'l', 1000, { density: 1.0, expiry: D(9) }),
      ing('d_queso', 'Queso crema', 'Lácteos', 95, 0.5, 'kg', 900, { expiry: D(14) }),
      ing('d_frutos', 'Frutos rojos congelados', 'Frutas', 150, 1, 'kg', 300, { minStock: 500, waste: 5 }),
      ing('d_polvo', 'Polvo para hornear', 'Otros ingredientes', 45, 200, 'g', 150),
      ing('d_vainilla', 'Extracto de vainilla', 'Otros ingredientes', 120, 250, 'ml', 200, { density: 1 }),
      ing('d_colorante', 'Colorante en gel', 'Colorantes', 60, 20, 'g', 40),
      ing('d_caja', 'Caja para pastel 25 cm', 'Empaques', 35, 1, 'pz', 6, { minStock: 5 }),
      ing('d_base', 'Base de cartón 25 cm', 'Empaques', 12, 1, 'pz', 10),
      ing('d_capacillo', 'Capacillos', 'Materiales desechables', 45, 100, 'pz', 120)
    ];
    const ri = (refId, qty, unit) => ({ id: Mo.uid('ri'), type: 'ing', refId, qty, unit });
    const rr = (refId, qty, unit) => ({ id: Mo.uid('ri'), type: 'rec', refId, qty, unit });
    const lb = (activity, minutes, rateId = 'lr_base') => ({ id: Mo.uid('lb'), activity, minutes, rateId });
    const rec = (o) => d({ ...Mo.newRecipe(), ...o });
    const R = [
      rec({ id: 'd_r_bizcocho', name: 'Bizcocho de chocolate', category: 'Masas', yieldQty: 1, yieldUnit: 'molde 24 cm', items: [ri('d_harina', 250, 'g'), ri('d_azucar', 300, 'g'), ri('d_cocoa', 75, 'g'), ri('d_huevo', 3, 'pz'), ri('d_leche', 1, 'taza'), ri('d_mantequilla', 120, 'g'), ri('d_polvo', 10, 'g')], labor: [lb('Preparación', 25), lb('Horneado con supervisión', 15)], variable: [{ id: 'v1', name: 'Gas del horno (45 min)', kind: 'Gas directo', amount: 900, basis: 'lote' }], times: { prep: 25, bake: 45, decor: 0, rest: 60, chill: 0 }, temp: '175 °C', steps: ['Cernir harina, cocoa y polvo para hornear.', 'Acremar mantequilla con azúcar; agregar huevos uno a uno.', 'Alternar secos y leche.', 'Hornear 45 min a 175 °C.'], allergens: ['Gluten', 'Huevo', 'Lácteos'] }),
      rec({ id: 'd_r_ganache', name: 'Ganache de chocolate', category: 'Coberturas', yieldQty: 600, yieldUnit: 'g', items: [ri('d_choco', 300, 'g'), ri('d_crema', 300, 'ml')], labor: [lb('Elaboración', 15)], times: { prep: 15, bake: 0, decor: 0, rest: 120, chill: 0 }, allergens: ['Lácteos'] }),
      rec({ id: 'd_r_butter', name: 'Buttercream de vainilla', category: 'Coberturas', yieldQty: 800, yieldUnit: 'g', items: [ri('d_mantequilla', 300, 'g'), ri('d_glass', 450, 'g'), ri('d_vainilla', 1, 'cdta'), ri('d_leche', 2, 'cda')], labor: [lb('Elaboración', 15)], times: { prep: 15, bake: 0, decor: 0, rest: 0, chill: 0 }, allergens: ['Lácteos'] }),
      rec({ id: 'd_r_frutos', name: 'Relleno de frutos rojos', category: 'Rellenos', yieldQty: 500, yieldUnit: 'g', items: [ri('d_frutos', 400, 'g'), ri('d_azucar', 100, 'g')], labor: [lb('Elaboración', 15)], times: { prep: 20, bake: 0, decor: 0, rest: 60, chill: 0 } }),
      rec({ id: 'd_r_pastel', name: 'Pastel de chocolate con frutos rojos', category: 'Pasteles', description: 'Dos capas de bizcocho, relleno de frutos rojos y cobertura de ganache.', yieldQty: 20, yieldUnit: 'porciones', items: [rr('d_r_bizcocho', 2, 'molde 24 cm'), rr('d_r_frutos', 400, 'g'), rr('d_r_ganache', 600, 'g'), { ...ri('d_caja', 1, 'pz'), fixed: true }, { ...ri('d_base', 1, 'pz'), fixed: true }], labor: [lb('Decoración', 45, 'lr_deco'), lb('Empaquetado', 10), lb('Limpieza', 15)], variable: [{ id: 'v2', name: 'Entrega local', kind: 'Entregas', amount: 6000, basis: 'pedido' }], times: { prep: 40, bake: 45, decor: 45, rest: 120, chill: 60 }, size: '24 cm, 2 capas', shelfLife: '3 días', storage: 'Refrigeración 4 °C', allergens: ['Gluten', 'Huevo', 'Lácteos'], difficulty: 'Media', salePrice: 95000 }),
      rec({ id: 'd_r_cupcakes', name: 'Cupcakes de vainilla', category: 'Cupcakes', yieldQty: 12, yieldUnit: 'piezas', items: [ri('d_harina', 200, 'g'), ri('d_azucar', 180, 'g'), ri('d_mantequilla', 110, 'g'), ri('d_huevo', 2, 'pz'), ri('d_leche', 120, 'ml'), ri('d_vainilla', 1, 'cdta'), ri('d_polvo', 8, 'g'), ri('d_capacillo', 12, 'pz'), rr('d_r_butter', 400, 'g')], labor: [lb('Preparación', 20), lb('Horneado con supervisión', 10), lb('Decoración', 30, 'lr_deco'), lb('Empaquetado', 10)], variable: [{ id: 'v3', name: 'Caja para 12', kind: 'Cajas', amount: 4000, basis: 'lote' }], times: { prep: 20, bake: 22, decor: 30, rest: 30, chill: 0 }, temp: '180 °C', shelfLife: '2 días', allergens: ['Gluten', 'Huevo', 'Lácteos'], salePrice: 38000 }),
      rec({ id: 'd_r_galletas', name: 'Galletas decoradas con glasé', category: 'Galletas', yieldQty: 24, yieldUnit: 'piezas', items: [ri('d_harina', 500, 'g'), ri('d_mantequilla', 250, 'g'), ri('d_azucar', 200, 'g'), ri('d_huevo', 1, 'pz'), ri('d_vainilla', 1, 'cdta'), ri('d_glass', 300, 'g'), ri('d_colorante', 5, 'g')], labor: [lb('Preparación', 30), lb('Horneado con supervisión', 15), lb('Decoración', 90, 'lr_deco'), lb('Empaquetado', 20)], variable: [{ id: 'v4', name: 'Bolsa celofán y listón', kind: 'Empaques', amount: 200, basis: 'unidad' }], times: { prep: 30, bake: 12, decor: 90, rest: 60, chill: 30 }, shelfLife: '15 días', allergens: ['Gluten', 'Huevo', 'Lácteos'], difficulty: 'Alta', salePrice: 65000 }),
      rec({ id: 'd_r_brownies', name: 'Brownies de chocolate', category: 'Brownies', yieldQty: 16, yieldUnit: 'piezas', items: [ri('d_choco', 200, 'g'), ri('d_mantequilla', 150, 'g'), ri('d_azucar', 250, 'g'), ri('d_huevo', 4, 'pz'), ri('d_harina', 120, 'g'), ri('d_cocoa', 40, 'g')], labor: [lb('Preparación', 20), lb('Horneado con supervisión', 10), lb('Empaquetado', 10)], times: { prep: 20, bake: 30, decor: 0, rest: 30, chill: 0 }, shelfLife: '5 días', allergens: ['Gluten', 'Huevo', 'Lácteos'], salePrice: 48000 }),
      rec({ id: 'd_r_cheesecake', name: 'Cheesecake de frutos rojos', category: 'Cheesecakes', yieldQty: 12, yieldUnit: 'porciones', items: [ri('d_queso', 0.9, 'kg'), ri('d_azucar', 200, 'g'), ri('d_huevo', 4, 'pz'), ri('d_crema', 200, 'ml'), ri('d_harina', 150, 'g'), ri('d_mantequilla', 100, 'g'), rr('d_r_frutos', 300, 'g')], labor: [lb('Preparación', 30), lb('Horneado con supervisión', 20), lb('Decoración', 15)], times: { prep: 30, bake: 60, decor: 15, rest: 240, chill: 360 }, temp: '160 °C baño María', shelfLife: '4 días', storage: 'Refrigeración', allergens: ['Gluten', 'Huevo', 'Lácteos'], salePrice: 72000 })
    ];
    const C = [
      d({ ...Mo.newClient(), id: 'd_c1', name: 'Mariana López (ficticio)', phone: '55 1234 5678', email: 'mariana@ejemplo.mx', birthday: '1990-05-14', preferences: 'Chocolate amargo', allergies: '' }),
      d({ ...Mo.newClient(), id: 'd_c2', name: 'Eventos Aurora (ficticio)', phone: '33 9876 5432', email: 'contacto@aurora.ejemplo', address: 'Av. Ficticia 123, Guadalajara' }),
      d({ ...Mo.newClient(), id: 'd_c3', name: 'Jorge Ramírez (ficticio)', phone: '81 5555 0101', allergies: 'Nuez' }),
      d({ ...Mo.newClient(), id: 'd_c4', name: 'Café Las Flores (ficticio)', phone: '55 4444 2323', notes: 'Pedido semanal de brownies' }),
      d({ ...Mo.newClient(), id: 'd_c5', name: 'Lucía Torres (ficticio)', phone: '22 2121 3434', birthday: '1987-11-02' })
    ];
    const SU = [
      d({ ...Mo.newSupplier(), id: 'd_sup1', name: 'Abarrotes El Trigal (ficticio)', phone: '55 1000 2000', products: 'Harinas, azúcar, polvo para hornear', leadDays: 1 }),
      d({ ...Mo.newSupplier(), id: 'd_sup2', name: 'Lácteos y Chocolates del Valle (ficticio)', phone: '55 3000 4000', products: 'Mantequilla, chocolate, crema', leadDays: 2 }),
      d({ ...Mo.newSupplier(), id: 'd_sup3', name: 'Central Repostera (ficticio)', phone: '55 5000 6000', products: 'Todo para repostería', leadDays: 3 })
    ];
    const SP = [
      ['d_sup1', 'd_harina', 4000, 1, 'kg'], ['d_sup3', 'd_harina', 21500, 5, 'kg'], ['d_sup2', 'd_choco', 28000, 1, 'kg'], ['d_sup3', 'd_choco', 129000, 5, 'kg'], ['d_sup2', 'd_mantequilla', 19000, 1, 'kg'], ['d_sup3', 'd_mantequilla', 17500, 1, 'kg']
    ].map(([supplierId, ingredientId, price, qty, unit], i) => d({ id: 'd_sp' + i, supplierId, ingredientId, price, qty, unit, date: D(-10 - i) }));
    const FX = [['Renta (proporción cocina)', 'Renta', 150000], ['Internet', 'Internet', 50000], ['Luz y agua base', 'Servicios básicos', 45000], ['Publicidad en redes', 'Publicidad fija', 30000], ['Software de diseño', 'Suscripciones', 25000]]
      .map(([name, category, amount], i) => d({ ...Mo.newFixed(), id: 'd_fx' + i, name, category, amount, period: 'mensual' }));
    const EQ = [d({ ...Mo.newEquipment(), id: 'd_eq1', name: 'Horno de convección', cost: 1200000, residual: 200000, lifeYears: 6, watts: 2400 }), d({ ...Mo.newEquipment(), id: 'd_eq2', name: 'Batidora planetaria', cost: 750000, residual: 50000, lifeYears: 5, watts: 500 })];

    Object.assign(state, {
      ingredients: I.concat(state.ingredients.filter((x) => !x.demo)), recipes: R.concat(state.recipes.filter((x) => !x.demo)), clients: C.concat(state.clients.filter((x) => !x.demo)), suppliers: SU.concat(state.suppliers.filter((x) => !x.demo)),
      supplierPrices: SP.concat(state.supplierPrices.filter((x) => !x.demo)), fixedCosts: FX.concat(state.fixedCosts.filter((x) => !x.demo)), equipment: EQ.concat(state.equipment.filter((x) => !x.demo))
    });
    // movimientos de compra iniciales (salidas de efectivo)
    for (const i of I) state.invMoves.push(d({ id: Mo.uid('mv'), date: D(-20), ingId: i.id, type: 'entrada', qty: i.stock, cost: M.round(i.stock * F.unitCost(i)), note: 'Compra inicial (ficticio)' }));

    const mkDeal = (clientId, items, o = {}) => {
      const cl = C.find((c) => c.id === clientId);
      const deal = { ...Mo.newDeal(state.settings), ...o };
      deal.items = items.map(([recipeId, qty, extra]) => { const r = R.find((x) => x.id === recipeId); return { ...Mo.newItem(), recipeId, name: r.name, qty, ...(extra || {}) }; });
      F.snapshotDeal(state, deal);
      deal.items.forEach((it) => { it.unitPrice = F.suggestItemPrice(state, deal, it); });
      return { clientId, clientName: cl.name, client: { name: cl.name, phone: cl.phone, email: cl.email, address: cl.address }, ...deal };
    };
    const quote = (issue, status, clientId, items, o = {}) => {
      state.seq.quote++;
      const q = d({ id: Mo.uid('q'), folio: Mo.folio('COT', state.seq.quote), revision: 1, issueDate: D(issue), validUntil: D(issue + state.settings.quoteValidityDays), status, eventType: o.eventType || 'Cumpleaños', eventDate: D(o.delivery ?? issue + 10), deliveryAt: D(o.delivery ?? issue + 10) + 'T' + (o.time || '12:00'), history: [{ at: D(issue), text: 'Cotización creada (ficticio)' }], ...mkDeal(clientId, items, o.deal) });
      state.quotes.push(q);
      return q;
    };
    const order = (q, status, o = {}) => {
      state.seq.order++;
      const od = d({ ...JSON.parse(JSON.stringify(q)), id: Mo.uid('o'), folio: Mo.folio('PED', state.seq.order), quoteId: q.id, status, createdAt: q.issueDate, payments: [], checklist: [{ id: 'c1', text: 'Confirmar diseño con el cliente', done: true }, { id: 'c2', text: 'Comprar insumos', done: status !== 'confirmado' }, { id: 'c3', text: 'Hornear', done: false }, { id: 'c4', text: 'Decorar', done: false }, { id: 'c5', text: 'Empacar y entregar', done: false }], reserved: false, consumed: false, history: [{ at: q.issueDate, text: 'Pedido creado desde ' + q.folio }] });
      delete od.history; od.history = [{ at: q.issueDate, text: 'Pedido creado desde ' + q.folio + ' (ficticio)' }];
      q.status = 'convertida'; q.orderId = od.id;
      const t = F.dealTotals(od);
      if (o.deposit) od.payments.push({ id: Mo.uid('pay'), date: Mo.addDays(q.issueDate, 1), amount: t.deposit, method: 'Transferencia', type: 'anticipo' });
      if (o.full) od.payments.push({ id: Mo.uid('pay'), date: od.deliveryAt.slice(0, 10), amount: t.total - F.paid(od), method: 'Efectivo', type: 'pago' });
      if (o.finalize) od.actual = { finalized: true, finalizedAt: od.deliveryAt.slice(0, 10), ingredients: M.round(t.ingredients * o.finalize.ing), variable: t.variable - t.commission, laborMinutes: Math.round(t.laborMinutes * o.finalize.labor), extras: o.finalize.extras || [] };
      if (o.consumed) od.consumed = true;
      if (o.reserve) od.reserved = true;
      state.orders.push(od);
      return od;
    };
    // Historia (pedidos entregados en los últimos ~2 meses)
    order(quote(-62, 'aceptada', 'd_c1', [['d_r_pastel', 20]], { delivery: -55, eventType: 'Cumpleaños' }), 'entregado', { deposit: true, full: true, finalize: { ing: 1.04, labor: 1.15 }, consumed: true });
    order(quote(-50, 'aceptada', 'd_c2', [['d_r_cupcakes', 36], ['d_r_galletas', 24]], { delivery: -41, eventType: 'Evento corporativo' }), 'entregado', { deposit: true, full: true, finalize: { ing: 0.98, labor: 1.1, extras: [{ name: 'Taxi por entrega urgente', amount: 12000 }] }, consumed: true });
    order(quote(-40, 'aceptada', 'd_c4', [['d_r_brownies', 32]], { delivery: -34, eventType: 'Cafetería' }), 'entregado', { deposit: true, full: true, finalize: { ing: 1, labor: 0.95 }, consumed: true });
    order(quote(-30, 'aceptada', 'd_c5', [['d_r_cheesecake', 12]], { delivery: -24, eventType: 'Aniversario' }), 'entregado', { deposit: true, full: true, finalize: { ing: 1.02, labor: 1 }, consumed: true });
    order(quote(-20, 'aceptada', 'd_c3', [['d_r_pastel', 30, { description: 'Pastel personalizado tema fútbol' }]], { delivery: -12, eventType: 'Cumpleaños', deal: { customPct: 15 } }), 'entregado', { deposit: true, full: true, finalize: { ing: 1.08, labor: 1.25 }, consumed: true });
    order(quote(-14, 'aceptada', 'd_c4', [['d_r_brownies', 48]], { delivery: -6, eventType: 'Cafetería' }), 'entregado', { deposit: true, full: true, finalize: { ing: 0.97, labor: 1 }, consumed: true });
    const canc = order(quote(-16, 'aceptada', 'd_c5', [['d_r_galletas', 48]], { delivery: -8, eventType: 'Baby shower' }), 'cancelado', { deposit: true });
    canc.history.push({ at: D(-10), text: 'Cancelado por el cliente; se conserva el anticipo según política (ficticio)' });
    // Próximos
    const p1 = order(quote(-5, 'aceptada', 'd_c1', [['d_r_cupcakes', 24]], { delivery: 2, eventType: 'Graduación', time: '16:00' }), 'preparacion', { deposit: true, reserve: true });
    const p2 = order(quote(-3, 'aceptada', 'd_c2', [['d_r_pastel', 40, { description: 'Pastel de dos pisos para boda civil' }]], { delivery: 5, eventType: 'Boda', time: '13:00', deal: { shipping: 15000 } }), 'confirmado', { deposit: true, reserve: true });
    order(quote(-2, 'aceptada', 'd_c3', [['d_r_cheesecake', 12]], { delivery: 9, eventType: 'Cumpleaños' }), 'pend_anticipo', {});
    // Cotizaciones abiertas
    quote(-4, 'pendiente', 'd_c5', [['d_r_galletas', 36]], { delivery: 12, eventType: 'Primera comunión' });
    quote(-9, 'rechazada', 'd_c2', [['d_r_cupcakes', 60]], { delivery: 3, eventType: 'Evento corporativo' });
    quote(-28, 'vencida', 'd_c1', [['d_r_brownies', 16]], { delivery: -10 });
    quote(-1, 'enviada', 'd_c4', [['d_r_brownies', 48]], { delivery: 7, eventType: 'Cafetería' });
    quote(0, 'borrador', 'd_c3', [['d_r_pastel', 20]], { delivery: 18 });
    // Planificación automática para pedidos próximos
    for (const o of [p1, p2]) state.activities.push(...DB.ops.planOrder(state, o).map((a) => ({ ...a, demo: true, done: a.date < T })));
    state.activities.push(d({ id: Mo.uid('act'), date: D(7), start: '', duration: 0, category: 'descanso', title: 'Día de descanso (ficticio)', done: false }));
    state.activities.push(d({ id: Mo.uid('act'), date: D(1), start: '18:00', duration: 60, category: 'personal', title: 'Clase de fondant (ficticio)', done: false }));
    state.expenses.push(d({ id: Mo.uid('ex'), date: D(-8), name: 'Mermas: galletas rotas del pedido cancelado', category: 'perdida', amount: 9000 }));
    state.settings.demoLoaded = true;
    return state;
  };

  DB.store = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof globalThis !== 'undefined' ? globalThis : this);
