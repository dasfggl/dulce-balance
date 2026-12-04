/* Dulce Balance · core/finance.js
 * Motor financiero: costos de recetas (con subrecetas), costos fijos,
 * mano de obra, precios, totales de cotizaciones/pedidos, consolidados.
 * Funciones puras: reciben el estado y devuelven resultados. Sin DOM.
 *
 * Fórmulas principales
 *  Costo total          = Costos variables + Mano de obra + Costos fijos asignados
 *  Ganancia             = Precio de venta neto − Costo total
 *  Margen               = Ganancia / Precio neto × 100
 *  Precio por margen    = Costo / (1 − (margen + comisión efectiva))
 *  Precio por recargo   = Costo × (1 + recargo) / (1 − comisión efectiva)
 *  comisión efectiva    = comisión × (1 + IVA) si se cobra IVA (la comisión se paga sobre el total cobrado)
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const M = DB.money || require('./money.js');
  const U = DB.units || require('./units.js');
  const F = {};

  const byId = (arr, id) => (arr || []).find((x) => x.id === id);
  F.byId = byId;

  /* ---------- Ingredientes ---------- */

  /** Costo (centavos, fraccionario) de usar qty/unit de un ingrediente. */
  F.ingredientLine = (ing, qty, unit) => {
    if (!ing) return { ok: false, error: 'Ingrediente no encontrado', cost: 0, costWithWaste: 0 };
    const conv = U.convert(Number(qty) || 0, unit, ing.unit, ing);
    if (!conv.ok) return { ok: false, error: conv.error, cost: 0, costWithWaste: 0 };
    if (!(ing.qty > 0)) return { ok: false, error: `«${ing.name}» no tiene cantidad de compra`, cost: 0, costWithWaste: 0 };
    const cost = (ing.price * conv.value) / ing.qty;
    const w = Math.min(Math.max(Number(ing.waste) || 0, 0), 95);
    const costWithWaste = cost / (1 - w / 100);
    return { ok: true, cost: M.round(cost), costWithWaste: M.round(costWithWaste), qtyInPurchaseUnit: conv.value, noPrice: !(ing.price > 0) };
  };
  /** Costo por unidad base (g, ml, pz, cm) en centavos fraccionarios. */
  F.unitCost = (ing) => {
    const c = U.convert(1, U.BASE[U.dimOf(ing.unit)], ing.unit, ing);
    return ing.qty > 0 ? (ing.price * c.value) / ing.qty : 0;
  };

  /* ---------- Mano de obra ---------- */
  F.rateOf = (state, rateId) => {
    const r = byId(state.laborRates, rateId) || byId(state.laborRates, state.settings.laborRateId) || (state.laborRates || [])[0];
    return r ? r.rate : 0;
  };
  F.laborCost = (minutes, rate) => M.round((minutes / 60) * rate);
  F.suggestHourlyRate = (desiredMonthly, hoursPerMonth) => (hoursPerMonth > 0 ? M.round(desiredMonthly / hoursPerMonth) : 0);

  /* ---------- Costos fijos ---------- */
  F.PERIOD_TO_MONTH = { semanal: 52 / 12, mensual: 1, trimestral: 1 / 3, anual: 1 / 12 };
  F.depreciation = (cost, residual, years) => {
    const base = Math.max((cost || 0) - (residual || 0), 0);
    if (!(years > 0)) return { annual: 0, monthly: 0 };
    return { annual: M.round(base / years), monthly: M.round(base / (years * 12)) };
  };
  F.monthlyFixed = (state) => {
    const fixed = (state.fixedCosts || []).filter((f) => f.active !== false)
      .map((f) => ({ id: f.id, name: f.name, monthly: M.round(f.amount * (F.PERIOD_TO_MONTH[f.period] ?? 1)) }));
    const dep = (state.equipment || []).filter((e) => e.active !== false)
      .map((e) => ({ id: e.id, name: 'Depreciación: ' + e.name, monthly: F.depreciation(e.cost, e.residual, e.lifeYears).monthly }));
    const fixedTotal = M.sum(fixed.map((x) => x.monthly));
    const depTotal = M.sum(dep.map((x) => x.monthly));
    return { lines: fixed.concat(dep), fixedTotal, depTotal, total: fixedTotal + depTotal };
  };
  /** Tasa de asignación según el método configurado. */
  F.fixedRates = (state) => {
    const a = state.settings.fixedAllocation;
    const monthly = F.monthlyFixed(state).total;
    return {
      monthly, method: a.method,
      perOrder: a.expectedOrders > 0 ? monthly / a.expectedOrders : 0,
      perHour: a.productiveHours > 0 ? monthly / a.productiveHours : 0,
      perUnit: a.expectedUnits > 0 ? monthly / a.expectedUnits : 0,
      manual: a.manualPerOrder || 0,
      invalid: (a.method === 'pedidos' && !(a.expectedOrders > 0)) || (a.method === 'horas' && !(a.productiveHours > 0)) || (a.method === 'unidades' && !(a.expectedUnits > 0))
    };
  };
  /** Costo fijo asignado a un trabajo. ctx = { orders, laborMinutes, units } */
  F.allocateFixed = (state, ctx) => {
    const r = F.fixedRates(state);
    const orders = ctx.orders ?? 1;
    switch (r.method) {
      case 'horas': return M.round(r.perHour * ((ctx.laborMinutes || 0) / 60));
      case 'unidades': return M.round(r.perUnit * (ctx.units || 0));
      case 'manual': return M.round(r.manual * orders);
      default: return M.round(r.perOrder * orders);
    }
  };

  /* ---------- Recetas ---------- */

  /**
   * Costo de una receta escalada `scale` veces (1 = un lote).
   * Recorre subrecetas sin duplicar costos e impide referencias circulares.
   * Los costos fijos NO se incluyen aquí; se asignan una sola vez al producto final.
   */
  F.recipeCost = (state, recipe, scale = 1, stack = [], top = true) => {
    const out = { ingredients: 0, variable: 0, labor: 0, laborMinutes: 0, laborBy: {}, lines: [], subs: [], warnings: [], error: null, needs: {}, ingCost: {} };
    if (!recipe) { out.error = 'Receta no encontrada'; return out; }
    if (stack.includes(recipe.id)) { out.error = 'Referencia circular: ' + stack.concat(recipe.id).map((id) => (byId(state.recipes, id) || {}).name || id).join(' → '); return out; }
    const st = stack.concat(recipe.id);
    const stale = (state.settings.staleDays || 60) * 864e5;
    for (const it of recipe.items || []) {
      const k = it.fixed ? 1 : scale;
      if (it.type === 'rec') {
        const sub = byId(state.recipes, it.refId);
        if (!sub) { out.warnings.push('Subreceta eliminada en ' + recipe.name); continue; }
        const frac = sub.yieldQty > 0 ? (Number(it.qty) || 0) / sub.yieldQty : 0;
        const r = F.recipeCost(state, sub, k * frac, st, false);
        if (r.error) { out.error = r.error; return out; }
        out.ingredients += r.ingredients; out.variable += r.variable; out.labor += r.labor; out.laborMinutes += r.laborMinutes;
        for (const a in r.laborBy) out.laborBy[a] = (out.laborBy[a] || 0) + r.laborBy[a];
        for (const id in r.needs) out.needs[id] = (out.needs[id] || 0) + r.needs[id];
        for (const id in r.ingCost) out.ingCost[id] = (out.ingCost[id] || 0) + r.ingCost[id];
        out.warnings.push(...r.warnings);
        out.subs.push({ id: sub.id, name: sub.name, qty: it.qty * k, unit: sub.yieldUnit, ingredients: r.ingredients, variable: r.variable, labor: r.labor, total: r.ingredients + r.variable + r.labor });
      } else {
        const ing = byId(state.ingredients, it.refId);
        const q = (Number(it.qty) || 0) * k;
        const l = F.ingredientLine(ing, q, it.unit);
        if (!l.ok) { out.warnings.push(l.error); out.lines.push({ id: it.refId, name: ing ? ing.name : '¿?', qty: q, unit: it.unit, cost: 0, costWithWaste: 0, error: l.error }); continue; }
        if (l.noPrice) out.warnings.push(`«${ing.name}» no tiene precio`);
        if (ing.priceUpdated && Date.now() - new Date(ing.priceUpdated + 'T12:00:00').getTime() > stale) out.warnings.push(`Precio de «${ing.name}» desactualizado (${ing.priceUpdated})`);
        out.ingredients += l.costWithWaste;
        const base = U.convert(q, it.unit, U.BASE[U.dimOf(ing.unit)], ing);
        const need = base.ok ? base.value / (1 - Math.min(ing.waste || 0, 95) / 100) : 0;
        out.needs[ing.id] = (out.needs[ing.id] || 0) + need;
        out.ingCost[ing.id] = (out.ingCost[ing.id] || 0) + l.costWithWaste;
        out.lines.push({ id: ing.id, name: ing.name, qty: q, unit: it.unit, cost: l.cost, costWithWaste: l.costWithWaste });
      }
    }
    for (const v of recipe.variable || []) {
      let amt = 0;
      if (v.basis === 'unidad') amt = v.amount * (recipe.yieldQty || 0) * scale;
      else if (v.basis === 'pedido') amt = top ? v.amount : v.amount * scale; // por pedido: una vez en el producto final
      else amt = v.amount * scale;
      out.variable += M.round(amt);
    }
    for (const l of recipe.labor || []) {
      const min = (Number(l.minutes) || 0) * (l.fixed ? 1 : scale);
      out.laborMinutes += min;
      out.labor += F.laborCost(min, F.rateOf(state, l.rateId));
      out.laborBy[l.activity] = (out.laborBy[l.activity] || 0) + min;
    }
    if (top && !(recipe.labor || []).length && !out.laborMinutes) out.warnings.push('No se ha considerado la mano de obra');
    out.warnings = [...new Set(out.warnings)];
    return out;
  };

  /** Busca si añadir `childId` dentro de `parentId` crearía un ciclo. */
  F.wouldCycle = (state, parentId, childId) => {
    if (parentId === childId) return true;
    const seen = new Set();
    const walk = (id) => {
      if (id === parentId) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      const r = byId(state.recipes, id);
      return !!r && (r.items || []).some((it) => it.type === 'rec' && walk(it.refId));
    };
    return walk(childId);
  };

  /* ---------- Precios ---------- */
  F.effCommission = (commissionPct, applyTax, taxRate) => (commissionPct || 0) * (applyTax ? 1 + (taxRate || 0) / 100 : 1);
  F.priceFromMargin = (cost, marginPct, commissionPct = 0) => {
    const d = 1 - (marginPct + commissionPct) / 100;
    if (!(d > 0)) return { ok: false, error: 'El margen más la comisión debe ser menor que 100%.', value: 0 };
    if (marginPct < 0) return { ok: false, error: 'El margen no puede ser negativo.', value: 0 };
    return { ok: true, value: M.round(cost / d) };
  };
  F.priceFromMarkup = (cost, markupPct, commissionPct = 0) => {
    const d = 1 - commissionPct / 100;
    if (!(d > 0)) return { ok: false, error: 'La comisión debe ser menor que 100%.', value: 0 };
    if (markupPct < 0) return { ok: false, error: 'El recargo no puede ser negativo.', value: 0 };
    return { ok: true, value: M.round((cost * (1 + markupPct / 100)) / d) };
  };
  /** Precio mínimo aceptable: el que cubre costos y comisión (ganancia 0). */
  F.minPrice = (cost, commissionPct = 0) => M.round(cost / (1 - Math.min(commissionPct, 99) / 100));
  F.marginToMarkup = (m) => (m < 100 ? (m / (100 - m)) * 100 : Infinity);
  F.markupToMargin = (r) => (r / (100 + r)) * 100;
  /** Redondeo comercial hacia arriba. Importes < $200 se redondean al peso. */
  F.roundCommercial = (cents, stepPesos) => {
    if (!(stepPesos > 0) || cents <= 0) return cents;
    const step = cents < 20000 ? 100 : stepPesos * 100;
    return Math.ceil(cents / step - 1e-9) * step;
  };
  F.suggestPrice = (state, cost, opts = {}) => {
    const s = state.settings;
    const c = F.effCommission(opts.commissionPct ?? s.payCommissionPct, opts.applyTax ?? false, opts.taxRate ?? s.taxRate);
    const mode = opts.mode || s.pricingMode;
    const r = mode === 'recargo' ? F.priceFromMarkup(cost, opts.markup ?? s.defaultMarkup, c) : F.priceFromMargin(cost, opts.margin ?? s.defaultMargin, c);
    if (!r.ok) return { ...r, rounded: 0, mode };
    return { ok: true, raw: r.value, rounded: opts.noRound ? r.value : F.roundCommercial(r.value, s.roundingStep), mode };
  };
  F.analyzePrice = (price, cost, commissionPct = 0) => {
    const commission = M.pctOf(price, commissionPct);
    const profit = price - cost - commission;
    return { commission, profit, margin: price > 0 ? (profit / price) * 100 : 0, markup: cost > 0 ? ((price - cost) / cost) * 100 : 0 };
  };

  /** Resumen financiero de una receta (un lote = un pedido). */
  F.recipeSummary = (state, recipe) => {
    const c = F.recipeCost(state, recipe, 1);
    const fixed = c.error ? 0 : F.allocateFixed(state, { orders: 1, laborMinutes: c.laborMinutes, units: recipe.yieldQty });
    const variableTotal = c.ingredients + c.variable;
    const total = variableTotal + c.labor + fixed;
    const s = state.settings;
    const sug = F.suggestPrice(state, total, recipe.targetMargin != null && recipe.targetMargin !== '' ? { margin: Number(recipe.targetMargin), mode: 'margen' } : {});
    const price = recipe.salePrice || 0;
    const an = F.analyzePrice(price, total, s.payCommissionPct);
    const alerts = [...c.warnings];
    if (c.error) alerts.unshift(c.error);
    if (price > 0 && price < total) alerts.push('El precio actual es inferior al costo');
    else if (price > 0 && an.margin < s.minMarginAlert) alerts.push(`Margen bajo (${an.margin.toFixed(1)}% < ${s.minMarginAlert}%)`);
    return {
      ...c, fixed, variableTotal, total, perPortion: recipe.yieldQty > 0 ? M.round(total / recipe.yieldQty) : 0,
      suggested: sug.ok ? sug.rounded : 0, suggestedRaw: sug.ok ? sug.raw : 0, suggestError: sug.ok ? null : sug.error,
      price, profit: price ? an.profit : 0, margin: price ? an.margin : 0, commission: an.commission, alerts
    };
  };

  /* ---------- Cotizaciones y pedidos ---------- */

  /** Fotografía de costos de un producto (cantidad en unidades de la receta). */
  F.itemSnapshot = (state, recipeId, qty) => {
    const r = byId(state.recipes, recipeId);
    if (!r) return null;
    const scale = r.yieldQty > 0 ? qty / r.yieldQty : 0;
    const c = F.recipeCost(state, r, scale);
    const breakdown = Object.keys(c.ingCost).map((id) => { const ing = byId(state.ingredients, id) || {}; return { id, name: ing.name || '¿?', qty: c.needs[id] || 0, unit: ing.unit ? U.BASE[U.dimOf(ing.unit)] : '', cost: c.ingCost[id] }; });
    return { ingredients: c.ingredients, variable: c.variable, labor: c.labor, laborMinutes: c.laborMinutes, laborBy: c.laborBy, needs: c.needs, breakdown, units: qty, unit: r.yieldUnit, warnings: c.warnings, error: c.error, at: new Date().toISOString() };
  };
  F.itemCostTotal = (it) => (it.cost ? it.cost.ingredients + it.cost.variable + it.cost.labor : 0);

  /**
   * Toma la fotografía de costos de todo el documento (cotización/pedido).
   * Se llama al agregar productos o al pedir "recalcular con costos actuales".
   * Una vez emitida/confirmada, los costos quedan congelados en el documento.
   */
  F.snapshotDeal = (state, deal) => {
    let minutes = 0, units = 0;
    for (const it of deal.items) {
      if (it.recipeId) it.cost = F.itemSnapshot(state, it.recipeId, Number(it.qty) || 0);
      if (it.cost) { minutes += it.cost.laborMinutes; units += it.cost.units; }
    }
    deal.fixedCost = F.allocateFixed(state, { orders: 1, laborMinutes: minutes, units });
    deal.commissionPct = state.settings.payCommissionPct;
    deal.snapshotAt = new Date().toISOString();
    return deal;
  };
  /** Precio unitario sugerido de un producto dentro de un documento. */
  F.suggestItemPrice = (state, deal, it) => {
    const totalItems = M.sum(deal.items.map(F.itemCostTotal));
    const own = F.itemCostTotal(it);
    const fixedShare = totalItems > 0 ? (deal.fixedCost * own) / totalItems : deal.fixedCost;
    const c = F.effCommission(deal.commissionPct, deal.applyTax, deal.taxRate);
    const r = F.priceFromMargin(own + fixedShare, deal.marginTarget ?? state.settings.defaultMargin, c);
    if (!r.ok || !(it.qty > 0)) return 0;
    return F.roundCommercial(M.round(r.value / it.qty), state.settings.roundingStep);
  };

  F.dealTotals = (deal) => {
    const lines = deal.items.map((it) => M.round((it.unitPrice || 0) * (Number(it.qty) || 0)));
    const extrasCharged = M.sum((deal.extras || []).filter((e) => e.kind === 'cobro').map((e) => e.amount));
    const extrasCost = M.sum((deal.extras || []).filter((e) => e.kind === 'costo').map((e) => e.amount));
    const subtotal = M.sum(lines) + extrasCharged;
    const urgency = M.pctOf(subtotal, deal.urgencyPct || 0);
    const custom = M.pctOf(subtotal, deal.customPct || 0);
    const gross = subtotal + urgency + custom;
    let discount = deal.discount && deal.discount.type === 'amt' ? deal.discount.value || 0 : M.pctOf(gross, (deal.discount && deal.discount.value) || 0);
    discount = Math.min(Math.max(discount, 0), gross);
    const shipping = deal.shipping || 0;
    const net = gross - discount + shipping;                // ingreso propio del negocio
    const tax = deal.applyTax ? M.pctOf(net, deal.taxRate || 0) : 0; // impuesto trasladado (no es ingreso)
    const total = net + tax;
    const deposit = deal.depositAmount != null && deal.depositAmount !== '' ? Math.min(deal.depositAmount, total) : M.pctOf(total, deal.depositPct || 0);
    const commission = M.pctOf(total, deal.commissionPct || 0);
    const ingredients = M.sum(deal.items.map((i) => (i.cost ? i.cost.ingredients : 0)));
    const variable = M.sum(deal.items.map((i) => (i.cost ? i.cost.variable : 0))) + extrasCost + commission;
    const labor = M.sum(deal.items.map((i) => (i.cost ? i.cost.labor : 0)));
    const laborMinutes = M.sum(deal.items.map((i) => (i.cost ? i.cost.laborMinutes : 0)));
    const fixed = deal.fixedCost || 0;
    const totalCost = ingredients + variable + labor + fixed;
    const profit = net - totalCost;
    const margin = net > 0 ? (profit / net) * 100 : 0;
    const c = F.effCommission(deal.commissionPct, deal.applyTax, deal.taxRate);
    const sug = F.priceFromMargin(totalCost - commission, deal.marginTarget ?? 35, c);
    return { lines, subtotal, urgency, custom, gross, discount, shipping, net, tax, total, deposit, commission, extrasCost, ingredients, variable, labor, laborMinutes, fixed, totalCost, profit, margin, suggestedNet: sug.ok ? sug.value : 0, minNet: F.minPrice(totalCost - commission, c) };
  };
  F.dealAlerts = (state, deal, t) => {
    const a = [];
    t = t || F.dealTotals(deal);
    if (!deal.items.length) a.push({ tone: 'warning', text: 'Agrega al menos un producto' });
    if (deal.items.some((i) => !i.cost)) a.push({ tone: 'warning', text: 'Hay productos sin receta: su costo no se conoce' });
    if (deal.items.some((i) => i.cost && i.cost.error)) a.push({ tone: 'error', text: 'Una receta tiene un error de cálculo (p. ej. referencia circular)' });
    const warns = [...new Set(deal.items.flatMap((i) => (i.cost && i.cost.warnings) || []))];
    warns.forEach((w) => a.push({ tone: 'warning', text: w }));
    if (t.net > 0 && t.net < t.totalCost) a.push({ tone: 'error', text: 'El precio es inferior al costo: este pedido genera pérdida' });
    else if (t.net > 0 && t.margin < state.settings.minMarginAlert) a.push({ tone: 'warning', text: `Margen bajo: ${t.margin.toFixed(1)}%` });
    if (t.discount > 0 && t.profit < 0) a.push({ tone: 'error', text: 'El descuento provoca pérdidas' });
    if (deal.items.length && t.labor === 0) a.push({ tone: 'warning', text: 'No se ha considerado la mano de obra' });
    return a;
  };

  /* ---------- Pagos y resultados de pedidos ---------- */
  F.paid = (order) => M.sum((order.payments || []).map((p) => (p.type === 'devolucion' ? -p.amount : p.amount)));
  F.orderBalance = (order) => {
    const t = F.dealTotals(order);
    if (order.status === 'cancelado') return 0;
    return Math.max(t.total - F.paid(order), 0);
  };
  /** Resultado estimado y real de un pedido. */
  F.orderResult = (state, order) => {
    const t = F.dealTotals(order);
    const paid = F.paid(order);
    const est = { net: t.net, ingredients: t.ingredients, variable: t.variable, labor: t.labor, fixed: t.fixed, totalCost: t.totalCost, profit: t.profit, margin: t.margin, laborMinutes: t.laborMinutes };
    let real = null;
    const a = order.actual;
    if (a && a.finalized) {
      const rate = t.laborMinutes > 0 ? t.labor / (t.laborMinutes / 60) : F.rateOf(state);
      const labor = F.laborCost(a.laborMinutes || 0, rate);
      const extras = M.sum((a.extras || []).map((e) => e.amount));
      const net = order.status === 'cancelado' ? Math.max(paid, 0) : t.net;
      const commission = order.status === 'cancelado' ? 0 : t.commission;
      const variable = (a.variable ?? (t.variable - t.commission)) + extras + commission;
      const ingredients = a.ingredients ?? t.ingredients;
      const totalCost = ingredients + variable + labor + t.fixed;
      const profit = net - totalCost;
      real = { net, ingredients, variable, labor, fixed: t.fixed, totalCost, profit, margin: net > 0 ? (profit / net) * 100 : 0, laborMinutes: a.laborMinutes || 0, extras };
    }
    return { totals: t, paid, balance: F.orderBalance(order), est, real, final: real || est };
  };

  /* ---------- Periodos y consolidados ---------- */
  F.periodRange = (key, ref = new Date(), custom = {}) => {
    const d = new Date(ref); d.setHours(12, 0, 0, 0);
    const iso = (x) => DB.models.isoDate(x);
    if (key === 'dia') return { from: iso(d), to: iso(d) };
    if (key === 'semana') { const s = new Date(d); const wd = (s.getDay() + 6) % 7; s.setDate(s.getDate() - wd); const e = new Date(s); e.setDate(s.getDate() + 6); return { from: iso(s), to: iso(e) }; }
    if (key === 'mes') return { from: iso(new Date(d.getFullYear(), d.getMonth(), 1, 12)), to: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)) };
    if (key === 'trimestre') { const q = Math.floor(d.getMonth() / 3) * 3; return { from: iso(new Date(d.getFullYear(), q, 1, 12)), to: iso(new Date(d.getFullYear(), q + 3, 0, 12)) }; }
    if (key === 'anio') return { from: d.getFullYear() + '-01-01', to: d.getFullYear() + '-12-31' };
    if (key === 'personalizado') return { from: custom.from || iso(d), to: custom.to || iso(d) };
    return { from: '0000-01-01', to: '9999-12-31' };
  };
  F.inRange = (date, r) => !!date && date.slice(0, 10) >= r.from && date.slice(0, 10) <= r.to;
  F.rangeDays = (r, state) => {
    let from = r.from, to = r.to;
    if (from === '0000-01-01') {
      const dates = (state.orders || []).map((o) => (o.deliveryAt || '').slice(0, 10)).filter(Boolean).sort();
      from = dates[0] || DB.models.today(); to = dates[dates.length - 1] || from;
    }
    return Math.max(1, Math.round((new Date(to + 'T12:00') - new Date(from + 'T12:00')) / 864e5) + 1);
  };

  /**
   * Consolidado del periodo. Base: FECHA DE ENTREGA del pedido.
   * fixedMode 'asignados': usa los costos fijos asignados a cada pedido.
   * fixedMode 'reales': ignora los asignados y usa los costos fijos del periodo
   *   (gastos fijos registrados o, si no hay, prorrateo del catálogo). Nunca suma ambos.
   */
  F.consolidate = (state, range, fixedMode = 'asignados') => {
    const rows = [];
    for (const o of state.orders || []) {
      if (!F.inRange(o.deliveryAt, range)) continue;
      const confirmed = DB.models.CONFIRMED_ORDER.includes(o.status);
      const lostCancelled = o.status === 'cancelado' && o.actual && o.actual.finalized;
      if (!confirmed && !lostCancelled) continue;
      const r = F.orderResult(state, o);
      rows.push({ order: o, res: r, f: r.final, isReal: !!r.real });
    }
    const s = (k) => M.sum(rows.map((x) => x.f[k]));
    const sales = s('net'), ingredients = s('ingredients'), variable = s('variable'), labor = s('labor');
    const fixedAssigned = s('fixed');
    const regFixed = M.sum((state.expenses || []).filter((e) => e.category === 'fijo' && F.inRange(e.date, range)).map((e) => e.amount));
    const prorated = M.round((F.monthlyFixed(state).total * F.rangeDays(range, state)) / 30.4375);
    const fixedReal = regFixed > 0 ? regFixed : prorated;
    const fixed = fixedMode === 'reales' ? fixedReal : fixedAssigned;
    const mermas = M.sum((state.invMoves || []).filter((m) => m.type === 'merma' && F.inRange(m.date, range)).map((m) => m.cost || 0));
    const otherLosses = M.sum((state.expenses || []).filter((e) => e.category === 'perdida' && F.inRange(e.date, range)).map((e) => e.amount));
    const profit = sales - ingredients - variable - labor - fixed - mermas - otherLosses;
    return { rows, sales, ingredients, variable, labor, fixed, fixedAssigned, fixedReal, fixedRealSource: regFixed > 0 ? 'registrados' : 'prorrateo', mermas, otherLosses, profit, margin: sales > 0 ? (profit / sales) * 100 : 0, laborMinutes: s('laborMinutes') };
  };

  /** Flujo de efectivo: base FECHA DE PAGO / COMPRA. Los anticipos son efectivo, no ganancia. */
  F.cashFlow = (state, range) => {
    let inflow = 0, deposits = 0, refunds = 0;
    for (const o of state.orders || []) for (const p of o.payments || []) {
      if (!F.inRange(p.date, range)) continue;
      if (p.type === 'devolucion') refunds += p.amount; else { inflow += p.amount; if (p.type === 'anticipo') deposits += p.amount; }
    }
    const purchases = M.sum((state.invMoves || []).filter((m) => m.type === 'entrada' && F.inRange(m.date, range)).map((m) => m.cost || 0));
    const expenses = M.sum((state.expenses || []).filter((e) => F.inRange(e.date, range) && e.category !== 'perdida').map((e) => e.amount));
    return { inflow, deposits, refunds, purchases, expenses, outflow: refunds + purchases + expenses, net: inflow - refunds - purchases - expenses };
  };

  /** Indicadores del dashboard. Cada uno declara su base de fechas. */
  F.metrics = (state, range) => {
    const Q = state.quotes || [], O = state.orders || [];
    const qs = Q.filter((q) => F.inRange(q.issueDate, range));
    const cnt = (st) => qs.filter((q) => q.status === st).length;
    const quoted = M.sum(qs.map((q) => F.dealTotals(q).total));
    const converted = cnt('convertida');
    const decided = qs.filter((q) => q.status !== 'borrador').length;
    const os = O.filter((o) => F.inRange(o.deliveryAt, range));
    const ocnt = (arr) => os.filter((o) => arr.includes(o.status)).length;
    const confirmedOrders = os.filter((o) => DB.models.CONFIRMED_ORDER.includes(o.status));
    const salesConfirmed = M.sum(confirmedOrders.map((o) => F.dealTotals(o).net));
    const delivered = os.filter((o) => o.status === 'entregado');
    const salesDelivered = M.sum(delivered.map((o) => F.dealTotals(o).net));
    const cash = F.cashFlow(state, range);
    const balances = M.sum(O.filter((o) => o.status !== 'cancelado').map(F.orderBalance));
    const cons = F.consolidate(state, range, 'asignados');
    const consReal = F.consolidate(state, range, 'reales');
    const estProfit = M.sum(confirmedOrders.map((o) => F.orderResult(state, o).est.profit));
    return {
      quotes: qs.length, quoted, pending: cnt('pendiente') + cnt('enviada'), accepted: cnt('aceptada'), rejected: cnt('rechazada'), expired: cnt('vencida'), converted, drafts: cnt('borrador'),
      conversion: decided > 0 ? (converted / decided) * 100 : 0,
      ordersConfirmed: ocnt(['confirmado', 'programado']), ordersProduction: ocnt(['preparacion', 'decoracion', 'listo']), ordersDelivered: delivered.length, ordersCancelled: ocnt(['cancelado']), ordersTentative: ocnt(DB.models.TENTATIVE_ORDER),
      ticket: confirmedOrders.length ? M.round(salesConfirmed / confirmedOrders.length) : 0,
      salesConfirmed, salesDelivered, cash, balances, cons, consReal, estProfit
    };
  };

  /** Punto de equilibrio mensual con base en el margen de contribución histórico. */
  F.breakEven = (state) => {
    const all = F.consolidate(state, F.periodRange('historico'), 'asignados');
    const contribution = all.sales - all.ingredients - all.variable - all.labor;
    const ratio = all.sales > 0 ? contribution / all.sales : 0;
    const monthly = F.monthlyFixed(state).total;
    const n = all.rows.length;
    const perOrder = n ? contribution / n : 0;
    return { monthlyFixed: monthly, cmRatio: ratio * 100, salesNeeded: ratio > 0 ? M.round(monthly / ratio) : 0, ordersNeeded: perOrder > 0 ? Math.ceil(monthly / perOrder) : 0, basedOn: n };
  };

  DB.finance = F;
  if (typeof module !== 'undefined') module.exports = F;
})(typeof globalThis !== 'undefined' ? globalThis : this);
