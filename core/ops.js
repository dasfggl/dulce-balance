/* Dulce Balance · core/ops.js
 * Operaciones: inventario (reservas, consumo, lista de compras),
 * planificación de producción hacia atrás y capacidad. Sin DOM.
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const M = DB.money || require('./money.js');
  const U = DB.units || require('./units.js');
  const Mo = DB.models || require('./models.js');
  const F = DB.finance || require('./finance.js');
  const O = {};

  /* ---------- Inventario ---------- */
  /** Necesidades de insumos de un documento, en unidad base de cada insumo. */
  O.requirements = (state, deal) => {
    const need = {};
    for (const it of deal.items || []) {
      const n = it.cost && it.cost.needs ? it.cost.needs : (it.recipeId ? (F.itemSnapshot(state, it.recipeId, it.qty) || {}).needs : null) || {};
      for (const id in n) need[id] = (need[id] || 0) + n[id];
    }
    return need;
  };
  /** Reservas vigentes: pedidos reservados que aún no consumen inventario. */
  O.reservations = (state, exceptOrderId) => {
    const r = {};
    for (const o of state.orders || []) {
      if (!o.reserved || o.consumed || o.status === 'cancelado' || o.id === exceptOrderId) continue;
      const n = O.requirements(state, o);
      for (const id in n) r[id] = (r[id] || 0) + n[id];
    }
    return r;
  };
  O.baseUnit = (ing) => U.BASE[U.dimOf(ing.unit)];
  O.packBase = (ing) => { const c = U.convert(ing.qty, ing.unit, O.baseUnit(ing), ing); return c.ok ? c.value : 0; };
  /** Aplica un movimiento de inventario (qty con signo, en unidad base). */
  O.applyMove = (state, move) => {
    const ing = F.byId(state.ingredients, move.ingId);
    if (!ing) return { ok: false, error: 'Insumo no encontrado' };
    if (move.type === 'consumo' && move.orderId && (state.invMoves || []).some((m) => m.type === 'consumo' && m.orderId === move.orderId && m.ingId === move.ingId))
      return { ok: false, error: 'Este pedido ya descontó ese insumo' };
    if (move.cost == null) move.cost = M.round(Math.abs(move.qty) * F.unitCost(ing));
    ing.stock = Math.max(0, (ing.stock || 0) + move.qty);
    (state.invMoves = state.invMoves || []).push({ id: Mo.uid('mv'), date: Mo.today(), ...move });
    return { ok: true };
  };
  /** Descuenta inventario de un pedido UNA sola vez (usa cantidades reales si existen). */
  O.consumeOrder = (state, order, actualNeeds) => {
    if (order.consumed) return { ok: false, error: 'El inventario de este pedido ya fue descontado' };
    const n = actualNeeds || O.requirements(state, order);
    for (const id in n) if (n[id] > 0) O.applyMove(state, { ingId: id, type: 'consumo', qty: -n[id], orderId: order.id, note: 'Consumo ' + order.folio });
    order.consumed = true;
    order.reserved = false;
    return { ok: true };
  };
  O.stockView = (state) => {
    const res = O.reservations(state);
    return (state.ingredients || []).map((ing) => {
      const reserved = res[ing.id] || 0;
      const available = (ing.stock || 0) - reserved;
      return { ing, unit: O.baseUnit(ing), stock: ing.stock || 0, reserved, available, low: available < (ing.minStock || 0), expired: ing.expiry && ing.expiry < Mo.today(), expiring: ing.expiry && ing.expiry >= Mo.today() && ing.expiry <= Mo.addDays(Mo.today(), 7) };
    });
  };
  /**
   * Lista de compras: pedidos no cancelados ni consumidos con entrega en el horizonte.
   * Faltante = necesidad − existencias (+ reposición a stock mínimo si se pide).
   */
  O.shoppingList = (state, horizonDays = 14, opts = {}) => {
    const to = Mo.addDays(Mo.today(), horizonDays);
    const need = {}; const from = {};
    for (const o of state.orders || []) {
      if (o.status === 'cancelado' || o.consumed || o.status === 'entregado') continue;
      if (!opts.includeTentative && Mo.TENTATIVE_ORDER.includes(o.status)) continue;
      const d = (o.deliveryAt || '').slice(0, 10);
      if (!d || d > to) continue;
      const n = O.requirements(state, o);
      for (const id in n) { need[id] = (need[id] || 0) + n[id]; (from[id] = from[id] || []).push(o.folio); }
    }
    const rows = [];
    for (const ing of state.ingredients || []) {
      const n = need[ing.id] || 0;
      const target = n + (opts.restockMin ? ing.minStock || 0 : 0);
      const missing = Math.max(0, target - (ing.stock || 0));
      if (missing <= 0) continue;
      const pack = O.packBase(ing);
      const packs = pack > 0 ? Math.ceil(missing / pack - 1e-9) : 0;
      rows.push({ ing, need: n, stock: ing.stock || 0, missing, unit: O.baseUnit(ing), packs, cost: packs * (ing.price || 0), orders: [...new Set(from[ing.id] || [])], checked: !!(state.shopping && state.shopping.checked[ing.id]) });
    }
    return { rows, budget: M.sum(rows.map((r) => r.cost)) };
  };
  /** Marca como comprado: registra entrada al inventario con su costo (salida de efectivo). */
  O.markBought = (state, row) => {
    O.applyMove(state, { ingId: row.ing.id, type: 'entrada', qty: row.packs * O.packBase(row.ing), cost: row.cost, note: 'Compra desde lista de compras' });
    state.shopping.checked[row.ing.id] = true;
  };

  /* ---------- Capacidad y calendario ---------- */
  O.isWorkDay = (state, iso) => {
    const wd = new Date(iso + 'T12:00').getDay();
    if (!state.settings.capacity.workDays.includes(wd)) return false;
    return !(state.activities || []).some((a) => a.category === 'descanso' && a.date === iso);
  };
  O.dayLoad = (state, iso) => {
    const acts = (state.activities || []).filter((a) => a.date === iso);
    const busy = M.sum(acts.filter((a) => a.category !== 'descanso').map((a) => Number(a.duration) || 0));
    const available = O.isWorkDay(state, iso) ? state.settings.capacity.hoursPerDay * 60 : 0;
    const deliveries = (state.orders || []).filter((o) => o.status !== 'cancelado' && (o.deliveryAt || '').slice(0, 10) === iso);
    const alerts = [];
    if (busy > available) alerts.push(available ? `Horas requeridas (${(busy / 60).toFixed(1)} h) superan las disponibles (${(available / 60).toFixed(1)} h)` : 'Hay actividades en un día no laborable');
    if (deliveries.length > state.settings.capacity.maxOrdersPerDay) alerts.push(`Saturación: ${deliveries.length} entregas (máximo ${state.settings.capacity.maxOrdersPerDay})`);
    // conflictos de horario
    const timed = acts.filter((a) => a.start && a.category !== 'descanso').map((a) => ({ a, s: toMin(a.start), e: toMin(a.start) + (Number(a.duration) || 0) })).sort((x, y) => x.s - y.s);
    let ovens = 0;
    for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length; j++) {
      if (timed[j].s < timed[i].e) {
        alerts.push(`Conflicto de horario: «${timed[i].a.title}» y «${timed[j].a.title}»`);
        if (timed[i].a.equipment === 'horno' && timed[j].a.equipment === 'horno') ovens++;
      }
    }
    if (ovens >= (state.settings.capacity.ovens || 1)) alerts.push('Dos actividades requieren el horno al mismo tiempo y la capacidad es insuficiente');
    return { acts, busy, available, deliveries, alerts: [...new Set(alerts)], ratio: available ? busy / available : busy ? 2 : 0 };
  };
  function toMin(hhmm) { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); }
  O.toMin = toMin;
  O.fromMin = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  /** Consulta disponibilidad antes de aceptar: minutos extra que requeriría el trabajo. */
  O.checkAvailability = (state, iso, extraMinutes = 0) => {
    const msgs = [];
    let ok = true;
    for (let i = 0; i <= 3; i++) {
      const d = Mo.addDays(iso, -i);
      const l = O.dayLoad(state, d);
      if (i === 0 && l.deliveries.length + 1 > state.settings.capacity.maxOrdersPerDay) { ok = false; msgs.push(`El ${d} ya tiene ${l.deliveries.length} entregas (máximo ${state.settings.capacity.maxOrdersPerDay}).`); }
      if (i === 0 && !O.isWorkDay(state, d)) msgs.push(`El ${d} no es día laboral.`);
      if (l.available && l.busy > l.available * 0.85) msgs.push(`El ${d} ya tiene ${(l.busy / 60).toFixed(1)} h ocupadas de ${(l.available / 60).toFixed(1)} h.`);
    }
    let free = 0;
    for (let i = 1; i <= 3; i++) { const l = O.dayLoad(state, Mo.addDays(iso, -i)); free += Math.max(0, l.available - l.busy); }
    if (extraMinutes > free) { ok = false; msgs.push(`Este trabajo requiere ${(extraMinutes / 60).toFixed(1)} h y solo hay ${(free / 60).toFixed(1)} h libres en los 3 días previos.`); }
    return { ok, msgs, free };
  };

  /**
   * Propuesta de actividades trabajando hacia atrás desde la entrega.
   * D: empaquetado + entrega · D-1: decoración/montaje · D-2: elaboración y horneado · D-3: compras.
   * Recorre hacia atrás días no laborables. Considera reposo/refrigeración largos.
   */
  O.planOrder = (state, order) => {
    const by = {};
    let rest = 0;
    for (const it of order.items || []) {
      const lb = (it.cost && it.cost.laborBy) || {};
      for (const k in lb) by[k] = (by[k] || 0) + lb[k];
      const r = F.byId(state.recipes, it.recipeId);
      if (r) rest = Math.max(rest, (r.times.rest || 0) + (r.times.chill || 0));
      if (r && r.times.bake) by.__bake = (by.__bake || 0) + r.times.bake;
    }
    const delivery = (order.deliveryAt || Mo.today()).slice(0, 10);
    const dTime = (order.deliveryAt || '').slice(11, 16) || '12:00';
    const prevWork = (iso) => { let d = Mo.addDays(iso, -1); for (let i = 0; i < 14 && !O.isWorkDay(state, d); i++) d = Mo.addDays(d, -1); return d; };
    const start = state.settings.capacity.start || '09:00';
    const acts = [];
    const add = (date, category, title, duration, extra = {}) => { if (duration > 0) acts.push({ id: Mo.uid('act'), date, start, duration: Math.round(duration), category, title: title + ' · ' + order.folio, orderId: order.id, done: false, auto: true, ...extra }); };
    const decor = (by['Decoración'] || 0) + (by['Diseño personalizado'] || 0);
    const prod = (by['Preparación'] || 0) + (by['Elaboración'] || 0) + (by['Horneado con supervisión'] || 0);
    const pack = (by['Empaquetado'] || 0) + (by['Limpieza'] || 0);
    const deliver = by['Entrega'] || 30;
    const buy = by['Compra de ingredientes'] || 45;
    const dDecor = decor > 0 ? prevWork(delivery) : null;
    let dProd = prevWork(dDecor || delivery);
    if (rest >= 8 * 60 && dDecor) dProd = prevWork(dProd);
    const dBuy = prevWork(dProd);
    add(dBuy, 'compras', 'Compra de ingredientes', buy);
    add(dProd, 'preparacion', 'Elaboración de bizcochos y rellenos', prod, { equipment: by.__bake ? 'horno' : '' });
    if (dDecor) add(dDecor, 'decoracion', 'Montaje y decoración', decor);
    add(delivery, 'empaque', 'Empaquetado', pack || 20, { start: O.fromMin(Math.max(toMin(dTime) - (pack || 20) - deliver, 360)) });
    add(delivery, 'entrega', 'Entrega', deliver, { start: dTime });
    return acts;
  };

  /** Alertas operativas generales (para el inicio y la agenda). */
  O.alerts = (state) => {
    const out = [];
    const today = Mo.today();
    for (const v of O.stockView(state)) {
      if (v.low) out.push({ tone: 'warning', icon: '▾', text: `Stock bajo: ${v.ing.name} (${M.fmtNum(v.available, 0)} ${v.unit} disponibles)` });
      if (v.expired) out.push({ tone: 'error', icon: '⌛', text: `Caducado: ${v.ing.name} (${v.ing.expiry})` });
      else if (v.expiring) out.push({ tone: 'warning', icon: '⌛', text: `Caduca pronto: ${v.ing.name} (${v.ing.expiry})` });
    }
    for (const o of state.orders || []) {
      if (o.status === 'cancelado' || o.status === 'entregado') continue;
      const d = (o.deliveryAt || '').slice(0, 10);
      const t = F.dealTotals(o);
      if (F.paid(o) < t.deposit && d) out.push({ tone: 'warning', icon: '$', text: `Anticipo pendiente: ${o.folio} (${o.clientName || ''})`, orderId: o.id });
      if (d && d >= today && d <= Mo.addDays(today, 2)) out.push({ tone: 'info', icon: '◷', text: `Entrega próxima: ${o.folio} el ${d}`, orderId: o.id });
      if (d && d < today) out.push({ tone: 'error', icon: '!', text: `Entrega vencida sin cerrar: ${o.folio} (${d})`, orderId: o.id });
    }
    const late = (state.activities || []).filter((a) => !a.done && a.date < today && a.category !== 'descanso' && a.category !== 'personal');
    if (late.length) out.push({ tone: 'warning', icon: '◴', text: `${late.length} actividad(es) atrasada(s)` });
    for (let i = 0; i < 14; i++) { const d = Mo.addDays(today, i); const l = O.dayLoad(state, d); l.alerts.forEach((a) => out.push({ tone: 'warning', icon: '▲', text: `${d}: ${a}`, date: d })); }
    const sl = O.shoppingList(state, 7);
    if (sl.rows.length) out.push({ tone: 'info', icon: '◫', text: `Faltan ${sl.rows.length} insumo(s) para los pedidos de la semana` });
    return out;
  };

  DB.ops = O;
  if (typeof module !== 'undefined') module.exports = O;
})(typeof globalThis !== 'undefined' ? globalThis : this);
