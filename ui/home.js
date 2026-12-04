/* Dulce Balance · ui/home.js — Inicio (dashboard), registros de origen y asistente de primer uso. */
(function () {
  const { html, useState, Icon, Card, Header, Stat, fm, Chips, Sheet, Field, Text, Money, Num, Sel, Seg, Toggle, Alerts, clone } = UI;
  const { finance: F, models: Mo, ops: O, money: M, store: S, theme: T } = DB;

  const PERIODS = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['trimestre', 'Trimestre'], ['anio', 'Año'], ['personalizado', 'Periodo'], ['historico', 'Histórico']];
  UI.PERIODS = PERIODS;
  const SECTIONS = { acciones: 'Accesos rápidos', kpis: 'Indicadores', embudo: 'Embudo comercial', dinero: '¿A dónde va mi dinero?', alertas: 'Alertas', entregas: 'Próximas entregas' };
  const QUICK = { cot: ['Nueva cotización', 'doc', () => APP.tab('cotizaciones', 'quoteWizard', {})], ped: ['Nuevo pedido', 'cake', () => APP.tab('agenda', 'quoteWizard', { asOrder: true })], rec: ['Nueva receta', 'book', () => APP.tab('recetas', 'recipeEdit', {})], ins: ['Nuevo insumo', 'box', () => APP.tab('gestion', 'ingredientEdit', {})], pago: ['Registrar pago', 'pay', () => UI.openPayment()], cal: ['Calendario', 'cal', () => APP.tab('agenda')] };

  const qRows = (s, r, f) => s.quotes.filter((q) => F.inRange(q.issueDate, r) && (!f || f(q))).map((q) => ({ t: q.folio + ' · ' + q.clientName, s: Mo.QUOTE_STATUS[q.status].label + ' · emitida ' + UI.fd(q.issueDate), v: F.dealTotals(q).total, go: () => APP.tab('cotizaciones', 'quoteDetail', { id: q.id }) }));
  const oRows = (s, r, f, val) => s.orders.filter((o) => F.inRange(o.deliveryAt, r) && (!f || f(o))).map((o) => ({ t: o.folio + ' · ' + o.clientName, s: Mo.ORDER_STATUS[o.status].label + ' · entrega ' + UI.fd(o.deliveryAt), v: val ? val(o) : F.dealTotals(o).net, go: () => APP.tab('agenda', 'orderDetail', { id: o.id }) }));
  const payRows = (s, r, type) => s.orders.flatMap((o) => (o.payments || []).filter((p) => F.inRange(p.date, r) && (!type || p.type === type) && (type || p.type !== 'devolucion')).map((p) => ({ t: o.folio + ' · ' + p.type, s: p.method + ' · ' + UI.fd(p.date), v: p.amount, go: () => APP.tab('agenda', 'orderDetail', { id: o.id }) })));
  const isC = (o) => Mo.CONFIRMED_ORDER.includes(o.status);
  const res = (s, o) => F.orderResult(s, o).final;
  const KPIS = [
    ['quotes', 'Cotizaciones realizadas', 'emisión', (m) => m.quotes, 'n', (s, r) => qRows(s, r)],
    ['quoted', 'Importe cotizado', 'emisión', (m) => m.quoted, '$', (s, r) => qRows(s, r)],
    ['qpend', 'Cotizaciones pendientes', 'emisión', (m) => m.pending, 'n', (s, r) => qRows(s, r, (q) => ['pendiente', 'enviada'].includes(q.status))],
    ['qacc', 'Aceptadas (sin convertir)', 'emisión', (m) => m.accepted, 'n', (s, r) => qRows(s, r, (q) => q.status === 'aceptada')],
    ['qrej', 'Rechazadas', 'emisión', (m) => m.rejected, 'n', (s, r) => qRows(s, r, (q) => q.status === 'rechazada')],
    ['qexp', 'Vencidas', 'emisión', (m) => m.expired, 'n', (s, r) => qRows(s, r, (q) => q.status === 'vencida')],
    ['qconv', 'Convertidas en pedido', 'emisión', (m) => m.converted, 'n', (s, r) => qRows(s, r, (q) => q.status === 'convertida')],
    ['conv', 'Tasa de conversión', 'emisión', (m) => m.conversion, '%', (s, r) => qRows(s, r, (q) => q.status !== 'borrador')],
    ['oconf', 'Pedidos confirmados', 'entrega', (m) => m.ordersConfirmed, 'n', (s, r) => oRows(s, r, (o) => ['confirmado', 'programado'].includes(o.status))],
    ['oprod', 'Pedidos en producción', 'entrega', (m) => m.ordersProduction, 'n', (s, r) => oRows(s, r, (o) => ['preparacion', 'decoracion', 'listo'].includes(o.status))],
    ['odel', 'Pedidos entregados', 'entrega', (m) => m.ordersDelivered, 'n', (s, r) => oRows(s, r, (o) => o.status === 'entregado')],
    ['ocan', 'Pedidos cancelados', 'entrega', (m) => m.ordersCancelled, 'n', (s, r) => oRows(s, r, (o) => o.status === 'cancelado')],
    ['ticket', 'Ticket promedio', 'entrega', (m) => m.ticket, '$', (s, r) => oRows(s, r, isC)],
    ['sconf', 'Ventas confirmadas', 'entrega', (m) => m.salesConfirmed, '$', (s, r) => oRows(s, r, isC), 'fIncome'],
    ['sdel', 'Ventas de pedidos entregados', 'entrega', (m) => m.salesDelivered, '$', (s, r) => oRows(s, r, (o) => o.status === 'entregado'), 'fIncome'],
    ['cash', 'Ingresos cobrados', 'pago', (m) => m.cash.inflow, '$', (s, r) => payRows(s, r), 'fIncome'],
    ['dep', 'Anticipos recibidos', 'pago', (m) => m.cash.deposits, '$', (s, r) => payRows(s, r, 'anticipo'), 'fDeposit'],
    ['bal', 'Saldos pendientes (total)', 'actual', (m) => m.balances, '$', (s) => s.orders.filter((o) => F.orderBalance(o) > 0).map((o) => ({ t: o.folio + ' · ' + o.clientName, s: 'Entrega ' + UI.fd(o.deliveryAt), v: F.orderBalance(o), go: () => APP.tab('agenda', 'orderDetail', { id: o.id }) })), 'fBalance'],
    ['buy', 'Compras de insumos', 'compra', (m) => m.cash.purchases, '$', (s, r) => s.invMoves.filter((x) => x.type === 'entrada' && F.inRange(x.date, r)).map((x) => ({ t: (F.byId(s.ingredients, x.ingId) || {}).name || 'Insumo', s: UI.fd(x.date) + ' · ' + (x.note || ''), v: x.cost })), 'fIngredients'],
    ['ingu', 'Ingredientes utilizados', 'entrega', (m) => m.cons.ingredients, '$', (s, r) => oRows(s, r, isC, (o) => res(s, o).ingredients), 'fIngredients'],
    ['var', 'Otros costos variables', 'entrega', (m) => m.cons.variable, '$', (s, r) => oRows(s, r, isC, (o) => res(s, o).variable), 'fVariable'],
    ['lab', 'Mano de obra', 'entrega', (m) => m.cons.labor, '$', (s, r) => oRows(s, r, isC, (o) => res(s, o).labor), 'fLabor'],
    ['fxa', 'Costos fijos asignados', 'entrega', (m) => m.cons.fixedAssigned, '$', (s, r) => oRows(s, r, isC, (o) => res(s, o).fixed), 'fFixed'],
    ['fxr', 'Costos fijos reales del periodo', 'periodo', (m) => m.cons.fixedReal, '$', (s) => F.monthlyFixed(s).lines.map((l) => ({ t: l.name, s: 'Mensual', v: l.monthly })), 'fFixed'],
    ['tcost', 'Costo total de producción', 'entrega', (m) => m.cons.ingredients + m.cons.variable + m.cons.labor + m.cons.fixedAssigned, '$', (s, r) => oRows(s, r, isC, (o) => res(s, o).totalCost)],
    ['uest', 'Utilidad estimada', 'entrega', (m) => m.estProfit, '$', (s, r) => oRows(s, r, isC, (o) => F.orderResult(s, o).est.profit), 'fProfit'],
    ['ureal', 'Utilidad real (fijos reales)', 'entrega', (m) => m.consReal.profit, '$', (s, r) => oRows(s, r, isC, (o) => res(s, o).profit), 'fProfit'],
    ['marg', 'Margen de rentabilidad', 'entrega', (m) => m.cons.margin, '%', (s, r) => oRows(s, r, isC, (o) => res(s, o).profit)],
    ['flow', 'Flujo de efectivo', 'pago', (m) => m.cash.net, '$', (s, r) => payRows(s, r)]
  ];
  UI.KPIS = KPIS;
  const defaultDash = () => ({ sections: Object.keys(SECTIONS), hidden: [], kpis: ['sconf', 'cash', 'bal', 'uest', 'ureal', 'marg', 'quotes', 'conv', 'oprod', 'ticket', 'dep', 'flow'], period: 'mes', chart: 'ambas', fixedMode: 'asignados', quick: Object.keys(QUICK) });

  UI.Records = ({ title, rows, onClose, basis }) => html`<${Sheet} title=${title} onClose=${onClose}>
    ${basis && html`<p class="muted small">Base de fechas: ${basis}. ${rows.length} registro(s).</p>`}
    ${rows.length ? html`<ul class="list">${rows.map((r) => html`<li><button class="li" onClick=${r.go ? () => { onClose(); r.go(); } : undefined}><div><b>${r.t}</b><small class="muted">${r.s}</small></div><span class="num">${typeof r.v === 'number' ? fm(r.v) : r.v}</span></button></li>`)}</ul>` : html`<p class="muted">No hay registros en este periodo.</p>`}
  <//>`;

  UI.views.home = function Home() {
    const s = APP.s;
    if (!s.dashboard) s.dashboard = defaultDash();
    const dash = s.dashboard;
    const [period, setPeriod] = useState(dash.period);
    const [custom, setCustom] = useState({ from: Mo.addDays(Mo.today(), -30), to: Mo.today() });
    const [edit, setEdit] = useState(false);
    const [rec, setRec] = useState(null);
    const range = F.periodRange(period, new Date(), custom);
    const m = F.metrics(s, range);
    const fixedMode = dash.fixedMode;
    const cons = fixedMode === 'reales' ? m.consReal : m.cons;
    const basisTxt = { emisión: 'fecha de emisión de la cotización', entrega: 'fecha de entrega del pedido', pago: 'fecha de recepción del pago', compra: 'fecha de compra', actual: 'saldo al día de hoy', periodo: 'prorrateo del periodo' };
    const fmtK = (v, f) => (f === '$' ? fm(v) : f === '%' ? M.fmtPct(v) : String(v));
    const setDash = (fn) => APP.commit((st) => fn(st.dashboard));
    const move = (arr, i, d) => { const a = arr.slice(); const j = i + d; if (j < 0 || j >= a.length) return a; [a[i], a[j]] = [a[j], a[i]]; return a; };

    const segs = [
      { label: 'Recuperación de insumos', v: cons.ingredients, token: 'fIngredients' },
      { label: 'Otros costos variables', v: cons.variable, token: 'fVariable' },
      { label: 'Mano de obra (tu sueldo)', v: cons.labor, token: 'fLabor' },
      { label: fixedMode === 'reales' ? 'Costos fijos reales' : 'Costos fijos asignados', v: cons.fixed, token: 'fFixed' },
      ...(cons.mermas + cons.otherLosses ? [{ label: 'Mermas y pérdidas registradas', v: cons.mermas + cons.otherLosses, token: 'fLoss' }] : []),
      { label: cons.profit >= 0 ? 'Ganancia del negocio' : 'Pérdida del negocio', v: Math.max(cons.profit, 0), token: 'fProfit' }
    ];
    const alerts = O.alerts(s);
    const upcoming = s.orders.filter((o) => !['cancelado', 'entregado'].includes(o.status) && (o.deliveryAt || '') >= Mo.today()).sort((a, b) => a.deliveryAt.localeCompare(b.deliveryAt)).slice(0, 5);

    const blocks = {
      acciones: () => html`<div class="quick">${dash.quick.filter((k) => QUICK[k]).map((k) => html`<button class="qa" onClick=${() => { UI.haptic(); QUICK[k][2](); }}><span class="qa-i"><${Icon} n=${QUICK[k][1]} /></span>${QUICK[k][0]}</button>`)}</div>`,
      kpis: () => html`<div class="stats">${dash.kpis.map((id) => KPIS.find((k) => k[0] === id)).filter(Boolean).map(([id, label, basis, val, f, rows, token]) => html`<${Stat} label=${label} value=${fmtK(val(m), f)} token=${token} sub=${'Base: ' + basis} tone=${(id === 'ureal' || id === 'uest' || id === 'flow') && val(m) < 0 ? 'loss' : ''} onClick=${() => setRec({ title: label, rows: rows(s, range), basis: basisTxt[basis] })} />`)}</div>`,
      embudo: () => { const steps = [['Cotizaciones', m.quotes], ['Enviadas o en respuesta', m.quotes - m.drafts], ['Aceptadas', m.accepted + m.converted], ['Convertidas en pedido', m.converted]]; const max = Math.max(1, m.quotes); return html`<${Card} title="Embudo comercial" sub=${'Base: fecha de emisión · conversión ' + M.fmtPct(m.conversion)}><ol class="funnel">${steps.map(([l, v], i) => html`<li><span class="f-bar" style=${`width:${Math.max((v / max) * 100, 6)}%;opacity:${1 - i * 0.16}`}></span><span class="f-l">${l}</span><b class="num">${v}</b></li>`)}</ol><p class="muted small">Una cotización convertida y su pedido cuentan como una sola venta.</p><//>`; },
      dinero: () => html`<${Card} title="¿A dónde va mi dinero?" sub=${'Ventas netas de pedidos confirmados, base: fecha de entrega. Usa costos reales en pedidos finalizados.'} right=${html`<${Seg} value=${fixedMode} set=${(v) => setDash((d) => (d.fixedMode = v))} options=${[['asignados', 'Fijos asignados'], ['reales', 'Fijos reales']]} />`}>
        ${cons.sales === 0 ? html`<p class="muted">No hay ventas confirmadas en este periodo. Cambia el periodo o registra un pedido.</p>` : html`
        <div class="money-split">${dash.chart !== 'barra' && html`<${UI.Donut} segs=${segs} center=${fm(cons.sales, { decimals: 0 })} sub="ventas" />`}
          <div class="grow">${dash.chart !== 'dona' && html`<${UI.SegBar} segs=${segs} />`}<${UI.Legend} segs=${segs} total=${cons.sales} /></div></div>
        <div class="owner-note"><div><small class="muted">Tu trabajo (mano de obra)</small><b class="num tx-fLabor">${fm(cons.labor)}</b></div><div><small class="muted">Utilidad del negocio</small><b class=${'num ' + (cons.profit < 0 ? 'tx-loss' : 'tx-fProfit')}>${cons.profit < 0 ? '▼ ' : ''}${fm(cons.profit)}</b></div><div><small class="muted">Lo que ganas tú en total</small><b class="num">${fm(cons.labor + cons.profit)}</b></div></div>
        <p class="muted small">La mano de obra es tu remuneración por el tiempo trabajado; la utilidad es lo que gana el negocio después de pagarte. ${fixedMode === 'reales' ? `Fijos reales: ${cons.fixedRealSource === 'registrados' ? 'gastos fijos registrados en el periodo' : 'prorrateo del catálogo mensual'} (no se suman los asignados).` : 'Fijos asignados: la cuota incluida en cada pedido.'}</p>`}
      <//>`,
      alertas: () => html`<${Card} title="Alertas" sub=${alerts.length + ' pendiente(s)'}>${alerts.length ? html`<${Alerts} list=${alerts.slice(0, 8)} />` : html`<p class="muted">Todo en orden.</p>`}<//>`,
      entregas: () => html`<${Card} title="Próximas entregas" right=${html`<button class="btn ghost sm" onClick=${() => APP.tab('agenda')}>Ver agenda</button>`}>${upcoming.length ? html`<ul class="list">${upcoming.map((o) => html`<li><button class="li" onClick=${() => APP.tab('agenda', 'orderDetail', { id: o.id })}><div><b>${o.folio} · ${o.clientName}</b><small class="muted">${UI.fd(o.deliveryAt, true)}</small></div><${UI.OStatus} st=${o.status} /></button></li>`)}</ul>` : html`<p class="muted">Sin entregas próximas.</p>`}<//>`
    };

    return html`<div>
      <${Header} title=${s.settings.business.name || 'Inicio'} sub=${'Resumen del negocio · ' + (range.from === '0000-01-01' ? 'histórico completo' : UI.fd(range.from) + ' – ' + UI.fd(range.to))} actions=${html`<button class=${'btn sm ' + (edit ? 'primary' : 'ghost')} onClick=${() => setEdit(!edit)}>${edit ? 'Listo' : 'Personalizar'}</button>`} />
      ${UI.demoBanner()}
      <${Chips} small value=${period} set=${setPeriod} options=${PERIODS} />
      ${period === 'personalizado' && html`<div class="row gap"><${Field} label="Desde"><input class="in" type="date" value=${custom.from} onInput=${(e) => setCustom({ ...custom, from: e.target.value })} /><//><${Field} label="Hasta"><input class="in" type="date" value=${custom.to} onInput=${(e) => setCustom({ ...custom, to: e.target.value })} /><//></div>`}
      ${edit && html`<${Card} title="Personalizar inicio" sub="Reordena, oculta y elige qué ver. Se guarda automáticamente.">
        <h4>Secciones</h4><ul class="sortlist">${dash.sections.map((k, i) => html`<li><${UI.Toggle} value=${!dash.hidden.includes(k)} set=${(v) => setDash((d) => (d.hidden = v ? d.hidden.filter((x) => x !== k) : [...d.hidden, k]))} label=${SECTIONS[k]} /><span class="row gap-s"><button class="iconbtn" aria-label="Subir" onClick=${() => setDash((d) => (d.sections = move(d.sections, i, -1)))}><${Icon} n="up" /></button><button class="iconbtn" aria-label="Bajar" onClick=${() => setDash((d) => (d.sections = move(d.sections, i, 1)))}><${Icon} n="dn" /></button></span></li>`)}</ul>
        <h4>Indicadores (en orden de prioridad)</h4><ul class="sortlist">${dash.kpis.map((id, i) => { const k = KPIS.find((x) => x[0] === id); return html`<li><span>${k[1]}</span><span class="row gap-s"><button class="iconbtn" aria-label="Subir" onClick=${() => setDash((d) => (d.kpis = move(d.kpis, i, -1)))}><${Icon} n="up" /></button><button class="iconbtn" aria-label="Bajar" onClick=${() => setDash((d) => (d.kpis = move(d.kpis, i, 1)))}><${Icon} n="dn" /></button><button class="iconbtn" aria-label="Ocultar" onClick=${() => setDash((d) => (d.kpis = d.kpis.filter((x) => x !== id)))}><${Icon} n="eyeoff" /></button></span></li>`; })}</ul>
        <${Field} label="Mostrar indicador oculto"><${Sel} value="" set=${(v) => v && setDash((d) => d.kpis.push(v))} options=${[['', 'Elegir…'], ...KPIS.filter((k) => !dash.kpis.includes(k[0])).map((k) => [k[0], k[1]])]} /><//>
        <${Field} label="Gráfica de distribución"><${Chips} value=${dash.chart} set=${(v) => setDash((d) => (d.chart = v))} options=${[['ambas', 'Dona y barra'], ['dona', 'Solo dona'], ['barra', 'Solo barra']]} /><//>
        <${Field} label="Accesos rápidos"><${Chips} multi value=${dash.quick} set=${(v) => setDash((d) => (d.quick = v))} options=${Object.entries(QUICK).map(([k, v]) => [k, v[0]])} /><//>
        <${Field} label="Periodo predeterminado"><${Sel} value=${dash.period} set=${(v) => { setDash((d) => (d.period = v)); setPeriod(v); }} options=${PERIODS} /><//>
        <button class="btn ghost" onClick=${() => UI.confirm({ title: 'Restaurar distribución original', text: 'Se restablecen secciones, indicadores y accesos.', yes: 'Restaurar', onYes: () => APP.commit((st) => (st.dashboard = defaultDash()), 'Distribución restaurada') })}>Restaurar distribución original</button>
      <//>`}
      ${dash.sections.filter((k) => !dash.hidden.includes(k)).map((k) => html`<div class="block">${blocks[k]()}</div>`)}
      ${rec && html`<${UI.Records} ...${rec} onClose=${() => setRec(null)} />`}
      ${UI.paymentSheet()}
    </div>`;
  };

  UI.demoBanner = () => (S.hasDemo(APP.s) ? html`<div class="banner"><span><b>Datos ficticios de demostración.</b> Los registros con la etiqueta «Ficticio» no son reales.</span><button class="btn sm ghost" onClick=${() => UI.confirm({ title: 'Eliminar datos de demostración', text: 'Se borran solo los registros ficticios. Lo que hayas capturado tú se conserva.', yes: 'Eliminar ficticios', danger: true, onYes: () => APP.commit((st) => S.removeDemo(st), 'Datos de demostración eliminados') })}>Eliminar ficticios</button></div>` : null);

  /* ---------- Registrar pago (acceso rápido) ---------- */
  let openPay = null;
  UI.openPayment = (orderId) => openPay && openPay(orderId || '');
  UI.paymentSheet = () => html`<${PaymentSheet} />`;
  function PaymentSheet() {
    const [orderId, setOrder] = useState(null);
    openPay = (id) => setOrder(id);
    if (orderId === null) return null;
    const s = APP.s;
    const open = s.orders.filter((o) => o.status !== 'cancelado' && F.orderBalance(o) > 0);
    if (!orderId) return html`<${Sheet} title="Registrar pago" onClose=${() => setOrder(null)}>${open.length ? html`<p class="muted small">Elige el pedido con saldo pendiente.</p><ul class="list">${open.map((o) => html`<li><button class="li" onClick=${() => setOrder(o.id)}><div><b>${o.folio} · ${o.clientName}</b><small class="muted">Entrega ${UI.fd(o.deliveryAt)}</small></div><span class="num">${fm(F.orderBalance(o))}</span></button></li>`)}</ul>` : html`<p class="muted">No hay pedidos con saldo pendiente.</p>`}<//>`;
    const o = F.byId(s.orders, orderId);
    return html`<${UI.PayForm} order=${o} onClose=${() => setOrder(null)} />`;
  }
  UI.PayForm = ({ order, onClose }) => {
    const t = F.dealTotals(order); const paid = F.paid(order); const bal = F.orderBalance(order);
    const [p, setP] = useState({ date: Mo.today(), amount: paid < t.deposit ? t.deposit - paid : bal, method: APP.s.settings.paymentMethods.split(',')[0] ? 'Transferencia' : 'Efectivo', type: paid < t.deposit ? 'anticipo' : 'pago', note: '' });
    const [err, setErr] = useState('');
    const save = (force) => {
      if (!(p.amount > 0)) return setErr('El importe debe ser mayor que cero.');
      if (p.type !== 'devolucion' && p.amount > bal && !force) return UI.confirm({ title: 'El pago excede el saldo', text: `El saldo es ${fm(bal)}. ¿Registrar ${fm(p.amount)} de todas formas?`, yes: 'Registrar', onYes: () => save(true) });
      if (!force && (order.payments || []).some((x) => x.date === p.date && x.amount === p.amount && x.type === p.type)) return UI.confirm({ title: 'Posible pago duplicado', text: 'Ya existe un pago igual con la misma fecha. ¿Registrarlo otra vez?', yes: 'Sí, es otro pago', onYes: () => save(true) });
      APP.commit((st) => { const o = F.byId(st.orders, order.id); o.payments.push({ id: Mo.uid('pay'), ...p }); o.history = o.history || []; o.history.push({ at: Mo.today(), text: `${p.type === 'devolucion' ? 'Devolución' : 'Pago'} ${fm(p.amount)} (${p.method})` }); if (o.status === 'pend_anticipo' && F.paid(o) >= F.dealTotals(o).deposit) { o.status = 'confirmado'; o.history.push({ at: Mo.today(), text: 'Confirmado al cubrir el anticipo' }); } }, 'Pago registrado');
      onClose();
    };
    return html`<${Sheet} title=${'Pago · ' + order.folio} onClose=${onClose} footer=${html`<button class="btn ghost" onClick=${onClose}>Cancelar</button><button class="btn primary" onClick=${() => save(false)}>Guardar pago</button>`}>
      <${UI.KV} rows=${[['Total', fm(t.total)], ['Anticipo requerido', fm(t.deposit)], ['Pagado', fm(paid)], ['Saldo', fm(bal), 'strong']]} />
      <div class="grid2"><${Field} label="Tipo"><${Sel} value=${p.type} set=${(v) => setP({ ...p, type: v })} options=${[['anticipo', 'Anticipo'], ['pago', 'Pago / liquidación'], ['devolucion', 'Devolución al cliente']]} /><//>
      <${Field} label="Importe" error=${err}><${Money} value=${p.amount} set=${(v) => { setErr(''); setP({ ...p, amount: v }); }} /><//>
      <${Field} label="Fecha"><input class="in" type="date" value=${p.date} onInput=${(e) => setP({ ...p, date: e.target.value })} /><//>
      <${Field} label="Método"><${Sel} value=${p.method} set=${(v) => setP({ ...p, method: v })} options=${Mo.PAYMENT_METHODS} /><//></div>
      <p class="muted small">Los anticipos son efectivo recibido; no se cuentan como ganancia hasta que el pedido se entrega.</p>
    <//>`;
  };

  /* ---------- Asistente de primer uso ---------- */
  UI.views.onboarding = function Onboarding() {
    const s = APP.s;
    const [step, setStep] = useState(0);
    const [d, setD] = useState({ name: s.settings.business.name === 'Mi repostería' ? '' : s.settings.business.name, currency: s.settings.currency, theme: s.appearance.activeId, rate: F.rateOf(s), margin: s.settings.defaultMargin, fixed: [['Renta', 0], ['Internet', 0], ['Servicios básicos', 0]], income: 1200000, hours: 120 });
    const finish = (demo, then) => {
      APP.commit((st) => {
        st.settings.business.name = d.name || 'Mi repostería'; st.settings.currency = d.currency; st.appearance.activeId = d.theme; st.settings.defaultMargin = Number(d.margin) || 35;
        const lr = F.byId(st.laborRates, st.settings.laborRateId); if (lr) lr.rate = d.rate;
        d.fixed.filter((f) => f[1] > 0).forEach(([name, amount]) => st.fixedCosts.push({ ...Mo.newFixed(), name, category: Mo.FIXED_CATEGORIES.includes(name) ? name : 'Otros gastos recurrentes', amount }));
        if (demo && !S.hasDemo(st)) S.loadDemo(st);
        st.settings.onboarded = true;
      }, demo ? 'Datos de demostración cargados' : 'Configuración guardada');
      if (then) then();
    };
    const steps = [
      () => html`<h2>Bienvenida a Dulce Balance</h2><p>Calcula cuánto te cuesta cada postre, cuánto cobrar, organiza pedidos y conoce tu ganancia real.</p>
        <div class="stack"><button class="btn primary" onClick=${() => setStep(1)}>Configurar mi negocio (2 minutos)</button><button class="btn" onClick=${() => finish(true)}>Explorar con datos ficticios de demostración</button><button class="btn ghost" onClick=${() => finish(false)}>Omitir por ahora</button></div>
        <p class="muted small">Puedes volver a este asistente desde Gestión › Configuración.</p>`,
      () => html`<h2>1. Tu negocio</h2><${Field} label="Nombre comercial"><${Text} value=${d.name} set=${(v) => setD({ ...d, name: v })} placeholder="Ej. Dulce Hogar Repostería" /><//>
        <${Field} label="2. Moneda" hint="Predeterminada: pesos mexicanos"><${Sel} value=${d.currency} set=${(v) => setD({ ...d, currency: v })} options=${[['MXN', 'Peso mexicano (MXN)'], ['USD', 'Dólar (USD)'], ['EUR', 'Euro (EUR)'], ['COP', 'Peso colombiano (COP)'], ['ARS', 'Peso argentino (ARS)'], ['CLP', 'Peso chileno (CLP)'], ['PEN', 'Sol (PEN)'], ['GTQ', 'Quetzal (GTQ)']]} /><//>`,
      () => html`<h2>3. Tema visual</h2><div class="theme-grid">${T.presets().map((p) => html`<button class=${'theme-sw ' + (d.theme === p.id ? 'on' : '')} onClick=${() => { setD({ ...d, theme: p.id }); APP.s.appearance.activeId = p.id; APP.applyTheme(); }}><span style=${`background:${p.light.bg}`}><i style=${`background:${p.light.primary}`}></i><i style=${`background:${p.light.secondary}`}></i><i style=${`background:${p.light.accent}`}></i></span>${p.name}</button>`)}</div>`,
      () => html`<h2>4. Mano de obra</h2><p class="muted">Tu tiempo tiene valor. La tarifa por hora se suma al costo de cada producto y es <b>tu sueldo</b>, distinto de la ganancia del negocio.</p>
        <${Field} label="Tarifa por hora"><${Money} value=${d.rate} set=${(v) => setD({ ...d, rate: v })} /><//>
        <div class="calc-box"><b>¿No sabes cuánto? Calcúlala</b><div class="grid2"><${Field} label="Ingreso mensual deseado"><${Money} value=${d.income} set=${(v) => setD({ ...d, income: v })} /><//><${Field} label="Horas productivas al mes"><${Num} value=${d.hours} set=${(v) => setD({ ...d, hours: v })} suffix="h" /><//></div>
        <p>Tarifa sugerida: <b>${fm(F.suggestHourlyRate(d.income, d.hours))}</b> por hora <button class="btn sm ghost" onClick=${() => setD({ ...d, rate: F.suggestHourlyRate(d.income, d.hours) })}>Usar</button></p></div>`,
      () => html`<h2>5. Costos fijos mensuales</h2><p class="muted">Gastos que pagas aunque no vendas: renta, internet, luz base… Se reparten entre tus pedidos.</p>
        ${d.fixed.map((f, i) => html`<div class="row gap"><${Text} value=${f[0]} set=${(v) => { const x = clone(d.fixed); x[i][0] = v; setD({ ...d, fixed: x }); }} aria-label="Concepto" /><${Money} value=${f[1]} set=${(v) => { const x = clone(d.fixed); x[i][1] = v; setD({ ...d, fixed: x }); }} aria-label="Importe mensual" /></div>`)}
        <button class="btn ghost sm" onClick=${() => setD({ ...d, fixed: [...d.fixed, ['Otro gasto', 0]] })}>Agregar otro</button>`,
      () => html`<h2>6. Margen de utilidad</h2><p class="muted"><b>Margen</b> = ganancia ÷ precio. Con costo de $400 y margen de 30% el precio es $571.43 (no $520; eso sería un <b>recargo</b> de 30% sobre el costo).</p>
        <${Field} label="Margen objetivo" hint="Entre 30% y 50% es común en repostería artesanal"><${Num} value=${d.margin} set=${(v) => setD({ ...d, margin: v })} suffix="%" /><//>`,
      () => html`<h2>7–9. Primeros registros</h2><p>Para obtener tu primer precio: registra un ingrediente, crea una receta con él y genera tu primera cotización.</p>
        <div class="stack"><button class="btn primary" onClick=${() => finish(false, () => APP.tab('gestion', 'ingredientEdit', {}))}>7. Registrar un ingrediente</button><button class="btn" onClick=${() => finish(false, () => APP.tab('recetas', 'recipeEdit', {}))}>8. Crear una receta</button><button class="btn" onClick=${() => finish(false, () => APP.tab('cotizaciones', 'quoteWizard', {}))}>9. Generar una cotización</button><button class="btn ghost" onClick=${() => finish(false)}>Terminar e ir al inicio</button><button class="btn ghost" onClick=${() => finish(true)}>Terminar y cargar datos ficticios</button></div>`
    ];
    return html`<div class="scrim onb"><div class="sheet" role="dialog" aria-modal="true" aria-label="Asistente de configuración">
      <div class="sheet-b">${step > 0 && html`<div class="dots" aria-label=${'Paso ' + step + ' de ' + (steps.length - 1)}>${steps.slice(1).map((_, i) => html`<i class=${i < step ? 'on' : ''}></i>`)}</div>`}${steps[step]()}</div>
      ${step > 0 && html`<div class="sheet-f"><button class="btn ghost" onClick=${() => setStep(step - 1)}>Atrás</button><button class="btn ghost" onClick=${() => finish(false)}>Omitir</button>${step < steps.length - 1 && html`<button class="btn primary" onClick=${() => setStep(step + 1)}>Siguiente</button>`}</div>`}
    </div></div>`;
  };
})();
