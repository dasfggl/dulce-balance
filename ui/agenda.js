/* Dulce Balance · ui/agenda.js — Calendario, planificación, pedidos y cierre con costos reales. */
(function () {
  const { html, useState, Icon, Card, Header, fm, Chips, Field, Text, Area, Money, Num, Sel, Search, Empty, Demo, Alerts, KV, clone, Toggle, Seg, Sheet, Meter } = UI;
  const { finance: F, models: Mo, ops: O, money: M } = DB;
  const DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const monthName = (y, m) => new Date(y, m, 1, 12).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });

  function eventsOn(s, iso, filt) {
    const ev = [];
    for (const o of s.orders) if ((o.deliveryAt || '').slice(0, 10) === iso && filt.includes('pedidos')) ev.push({ kind: 'order', o, token: Mo.ORDER_STATUS[o.status].cal, title: (Mo.TENTATIVE_ORDER.includes(o.status) ? 'Tentativo · ' : 'Entrega · ') + o.folio, time: (o.deliveryAt || '').slice(11, 16) });
    for (const a of s.activities) if (a.date === iso && filt.includes(a.category === 'descanso' || a.category === 'personal' ? 'personal' : a.category === 'compras' ? 'compras' : a.category === 'cobro' || a.category === 'recordatorio' ? 'recordatorios' : 'produccion')) ev.push({ kind: 'act', a, token: Mo.ACTIVITY_CATS[a.category].token, title: a.title, time: a.start });
    if (filt.includes('recordatorios')) {
      for (const q of s.quotes) if (['enviada', 'pendiente'].includes(q.status) && q.validUntil === iso) ev.push({ kind: 'quote', q, token: 'cReminder', title: 'Vence ' + q.folio });
      for (const o of s.orders) if (o.status === 'pend_anticipo' && Mo.addDays((o.deliveryAt || '').slice(0, 10), -3) === iso) ev.push({ kind: 'order', o, token: 'warning', title: 'Límite de anticipo · ' + o.folio });
      for (const o of s.orders) if (!['cancelado'].includes(o.status) && F.orderBalance(o) > 0 && (o.deliveryAt || '').slice(0, 10) === iso && F.paid(o) > 0) ev.push({ kind: 'order', o, token: 'fBalance', title: 'Cobrar saldo · ' + o.folio });
    }
    return ev.sort((x, y) => (x.time || '99').localeCompare(y.time || '99'));
  }

  UI.views.agenda = function Agenda() {
    const s = APP.s;
    const [tab, setTab] = useState('calendario');
    const [view, setView] = useState('mes');
    const [sel, setSel] = useState(Mo.today());
    const [cursor, setCursor] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });
    const [filt, setFilt] = useState(['pedidos', 'produccion', 'compras', 'recordatorios', 'personal']);
    const [act, setAct] = useState(null);
    return html`<div>
      <${Header} title="Agenda" sub="Pedidos, producción y entregas" actions=${html`<button class="btn sm ghost" onClick=${() => setAct({ date: sel })}><${Icon} n="plus" s=${16} /> Actividad</button><button class="btn primary sm" onClick=${() => APP.go('quoteWizard', { asOrder: true })}><${Icon} n="plus" s=${16} /> Pedido</button>`} />
      <${Seg} value=${tab} set=${setTab} options=${[['calendario', 'Calendario'], ['pedidos', 'Pedidos'], ['compras', 'Lista de compras']]} />
      ${tab === 'calendario' && html`
        <${Chips} small value=${view} set=${setView} options=${[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes'], ['agenda', 'Agenda'], ['linea', 'Línea de tiempo']]} />
        <${Chips} small multi value=${filt} set=${setFilt} options=${[['pedidos', 'Pedidos'], ['produccion', 'Producción'], ['compras', 'Compras'], ['recordatorios', 'Recordatorios'], ['personal', 'Personal y descanso']]} />
        ${view === 'mes' && html`<${Month} s=${s} cursor=${cursor} setCursor=${setCursor} sel=${sel} setSel=${setSel} filt=${filt} />`}
        ${view === 'semana' && html`<${Week} s=${s} sel=${sel} setSel=${setSel} filt=${filt} />`}
        ${view === 'agenda' && html`<${AgendaList} s=${s} filt=${filt} setSel=${(d) => { setSel(d); setView('dia'); }} />`}
        ${view === 'linea' && html`<${Timeline} s=${s} sel=${sel} />`}
        ${(view === 'mes' || view === 'dia' || view === 'semana') && html`<${Day} s=${s} iso=${sel} setSel=${setSel} filt=${filt} onAct=${setAct} big=${view === 'dia'} />`}
        <${Legend} />`}
      ${tab === 'pedidos' && html`<${Orders} s=${s} />`}
      ${tab === 'compras' && html`<${UI.Shopping} />`}
      ${act && html`<${ActivityForm} a=${act} onClose=${() => setAct(null)} />`}
    </div>`;
  };

  function Legend() { const items = [['cConfirmed', 'Confirmado'], ['cPending', 'Pendiente'], ['cDelivered', 'Entregado'], ['cCancelled', 'Cancelado'], ['cProduction', 'Producción'], ['cPurchase', 'Compras'], ['cReminder', 'Recordatorio'], ['cRest', 'Descanso'], ['cOverload', 'Sobrecarga']]; return html`<ul class="legend inline">${items.map(([t, l]) => html`<li><i style=${`background:var(--${t})`} aria-hidden="true"></i>${l}</li>`)}</ul>`; }

  function Month({ s, cursor, setCursor, sel, setSel, filt }) {
    const first = new Date(cursor.y, cursor.m, 1, 12); const off = (first.getDay() + 6) % 7; const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const cells = []; for (let i = 0; i < off; i++) cells.push(null); for (let d = 1; d <= days; d++) cells.push(Mo.isoDate(new Date(cursor.y, cursor.m, d, 12)));
    const mv = (k) => { const d = new Date(cursor.y, cursor.m + k, 1); setCursor({ y: d.getFullYear(), m: d.getMonth() }); };
    return html`<div class="card cal">
      <div class="row between"><button class="iconbtn" aria-label="Mes anterior" onClick=${() => mv(-1)}><${Icon} n="back" /></button><b class="cap">${monthName(cursor.y, cursor.m)}</b><button class="iconbtn" aria-label="Mes siguiente" onClick=${() => mv(1)}><${Icon} n="chev" /></button></div>
      <div class="cal-g">${DOW.map((d) => html`<span class="dow">${d}</span>`)}${cells.map((iso) => { if (!iso) return html`<span></span>`; const ev = eventsOn(s, iso, filt); const l = O.dayLoad(s, iso); const rest = s.activities.some((a) => a.category === 'descanso' && a.date === iso);
        return html`<button class=${UI.cls('cal-d', iso === sel && 'on', iso === Mo.today() && 'today', rest && 'rest', l.alerts.length && 'over')} onClick=${() => setSel(iso)} aria-label=${iso + ': ' + ev.length + ' eventos' + (l.alerts.length ? ', alerta de capacidad' : '')}>
          <span class="n">${Number(iso.slice(8))}</span><span class="dots">${ev.slice(0, 4).map((e) => html`<i style=${`background:var(--${e.token})`}></i>`)}</span>${l.available > 0 && l.busy > 0 && html`<${Meter} ratio=${l.ratio} label="Ocupación" />`}${l.alerts.length ? html`<span class="ov" aria-hidden="true">!</span>` : null}</button>`; })}</div></div>`;
  }

  function Week({ s, sel, setSel, filt }) {
    const d0 = new Date(sel + 'T12:00'); const start = Mo.addDays(sel, -((d0.getDay() + 6) % 7));
    const days = [...Array(7)].map((_, i) => Mo.addDays(start, i));
    return html`<div class="card"><div class="row between"><button class="iconbtn" aria-label="Semana anterior" onClick=${() => setSel(Mo.addDays(sel, -7))}><${Icon} n="back" /></button><b>Semana del ${UI.fd(start)}</b><button class="iconbtn" aria-label="Semana siguiente" onClick=${() => setSel(Mo.addDays(sel, 7))}><${Icon} n="chev" /></button></div>
      <div class="week">${days.map((iso) => { const ev = eventsOn(s, iso, filt); const l = O.dayLoad(s, iso); return html`<button class=${UI.cls('wk-d', iso === sel && 'on')} onClick=${() => setSel(iso)}><b class="cap">${new Date(iso + 'T12:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric' })}</b><${Meter} ratio=${l.ratio} label="Ocupación" /><small class="muted">${(l.busy / 60).toFixed(1)}/${(l.available / 60).toFixed(0)} h</small>${ev.map((e) => html`<span class="ev" style=${`--ev:var(--${e.token})`}>${e.time ? e.time + ' ' : ''}${e.title}</span>`)}</button>`; })}</div></div>`;
  }

  function AgendaList({ s, filt, setSel }) {
    const days = [...Array(30)].map((_, i) => Mo.addDays(Mo.today(), i)).map((iso) => ({ iso, ev: eventsOn(s, iso, filt) })).filter((x) => x.ev.length);
    return html`<div class="card">${days.length ? days.map(({ iso, ev }) => html`<div class="ag-d"><button class="link cap" onClick=${() => setSel(iso)}>${UI.fd(iso, 'd')}</button><ul>${ev.map((e) => html`<li style=${`--ev:var(--${e.token})`} class="ev">${e.time ? e.time + ' · ' : ''}${e.title}</li>`)}</ul></div>`) : html`<p class="muted">Sin eventos en los próximos 30 días.</p>`}</div>`;
  }

  function Timeline({ s, sel }) {
    const start = Mo.addDays(sel, -2); const days = [...Array(14)].map((_, i) => Mo.addDays(start, i));
    const orders = s.orders.filter((o) => o.status !== 'cancelado' && (s.activities.some((a) => a.orderId === o.id && days.includes(a.date)) || days.includes((o.deliveryAt || '').slice(0, 10))));
    return html`<div class="card"><p class="muted small">Producción por pedido, 14 días desde ${UI.fd(start)}. Cada celda muestra las actividades de ese día.</p><div class="chart-x"><table class="tl"><thead><tr><th>Pedido</th>${days.map((d) => html`<th class=${d === Mo.today() ? 'today' : ''}>${Number(d.slice(8))}</th>`)}</tr></thead><tbody>
      ${orders.map((o) => html`<tr><th><button class="link" onClick=${() => APP.go('orderDetail', { id: o.id })}>${o.folio}</button></th>${days.map((d) => { const acts = s.activities.filter((a) => a.orderId === o.id && a.date === d); const del = (o.deliveryAt || '').slice(0, 10) === d; return html`<td>${acts.map((a) => html`<span class="tl-c" title=${a.title} style=${`background:var(--${Mo.ACTIVITY_CATS[a.category].token})`}>${a.category.slice(0, 3)}</span>`)}${del && html`<span class="tl-c del" title="Entrega">ENT</span>`}</td>`; })}</tr>`)}
      ${!orders.length && html`<tr><td colspan="15" class="muted">Sin pedidos en este rango.</td></tr>`}</tbody></table></div></div>`;
  }

  function Day({ s, iso, setSel, filt, onAct, big }) {
    const ev = eventsOn(s, iso, filt); const l = O.dayLoad(s, iso);
    const orders = l.deliveries;
    const prodOrders = s.orders.filter((o) => s.activities.some((a) => a.orderId === o.id && a.date === iso && ['preparacion', 'horneado', 'compras'].includes(a.category)));
    const need = {}; prodOrders.forEach((o) => { const n = O.requirements(s, o); for (const k in n) need[k] = (need[k] || 0) + n[k]; });
    const sumT = (k) => M.sum(orders.filter((o) => o.status !== 'cancelado').map((o) => F.orderResult(s, o).est[k]));
    const move = (a, n) => APP.commit((st) => { const x = F.byId(st.activities, a.id); x.date = Mo.addDays(x.date, n); }, 'Actividad reprogramada');
    return html`<${Card} title=${UI.fd(iso, true)} sub=${O.isWorkDay(s, iso) ? 'Día laboral' : 'Día no laborable'} right=${html`<span class="row gap-s"><button class="iconbtn" aria-label="Día anterior" onClick=${() => setSel(Mo.addDays(iso, -1))}><${Icon} n="back" /></button><button class="iconbtn" aria-label="Día siguiente" onClick=${() => setSel(Mo.addDays(iso, 1))}><${Icon} n="chev" /></button></span>`}>
      <div class="stats sm"><${UI.Stat} label="Pedidos programados" value=${orders.length} /><${UI.Stat} label="Horas de trabajo" value=${(l.busy / 60).toFixed(1) + ' h'} /><${UI.Stat} label="Horas disponibles" value=${(Math.max(l.available - l.busy, 0) / 60).toFixed(1) + ' h'} /><${UI.Stat} label="Importe de pedidos" value=${fm(sumT('net'))} /><${UI.Stat} label="Costo estimado" value=${fm(sumT('totalCost'))} /><${UI.Stat} label="Ganancia estimada" value=${fm(sumT('profit'))} /></div>
      <${Meter} ratio=${l.ratio} label="Ocupación del día" />
      <${Alerts} list=${l.alerts.map((a) => ({ tone: 'error', text: a }))} />
      ${big && html`<div class="hours">${[...Array(13)].map((_, i) => { const h = 7 + i; const at = ev.filter((e) => e.time && Number(e.time.slice(0, 2)) === h); return html`<div class="hr"><small class="muted num">${String(h).padStart(2, '0')}:00</small><div>${at.map((e) => html`<span class="ev" style=${`--ev:var(--${e.token})`}>${e.time} ${e.title}</span>`)}</div></div>`; })}</div>`}
      ${ev.length ? html`<ul class="list">${ev.map((e) => html`<li class="ev-row" style=${`--ev:var(--${e.token})`}>
        ${e.kind === 'act' ? html`<label class="mini"><input type="checkbox" checked=${e.a.done} onChange=${(x) => APP.commit((st) => (F.byId(st.activities, e.a.id).done = x.target.checked))} aria-label="Hecha" /></label>` : null}
        <button class="li" onClick=${() => (e.kind === 'order' ? APP.go('orderDetail', { id: e.o.id }) : e.kind === 'quote' ? APP.tab('cotizaciones', 'quoteDetail', { id: e.q.id }) : onAct(e.a))}><div><b class=${e.kind === 'act' && e.a.done ? 'done' : ''}>${e.title}</b><small class="muted">${e.time || 'Todo el día'}${e.kind === 'act' && e.a.duration ? ' · ' + e.a.duration + ' min' : ''}${e.kind === 'act' ? ' · ' + Mo.ACTIVITY_CATS[e.a.category].label : ''}</small></div></button>
        ${e.kind === 'act' && html`<span class="row gap-s"><button class="iconbtn" aria-label="Mover un día antes" onClick=${() => move(e.a, -1)}><${Icon} n="up" /></button><button class="iconbtn" aria-label="Mover un día después" onClick=${() => move(e.a, 1)}><${Icon} n="dn" /></button></span>`}</li>`)}</ul>` : html`<p class="muted">Sin actividades este día.</p>`}
      ${Object.keys(need).length ? html`<h4>Ingredientes necesarios para la producción del día</h4><ul class="chips-list">${Object.entries(need).map(([id, q]) => { const ing = F.byId(s.ingredients, id); return ing ? html`<li>${ing.name}: <b class="num">${M.fmtNum(q, 0)} ${O.baseUnit(ing)}</b></li>` : null; })}</ul>` : null}
      <button class="btn ghost sm" onClick=${() => onAct({ date: iso })}><${Icon} n="plus" s=${16} /> Agregar actividad este día</button>
    <//>`;
  }

  function ActivityForm({ a, onClose }) {
    const s = APP.s; const isNew = !a.id;
    const [x, setX] = useState(() => ({ id: Mo.uid('act'), date: Mo.today(), start: '09:00', duration: 60, category: 'preparacion', title: '', orderId: '', done: false, ...clone(a) }));
    const save = () => { if (!x.title.trim()) return UI.toast('Escribe un título', 'error'); APP.commit((st) => { const i = st.activities.findIndex((y) => y.id === x.id); if (i >= 0) st.activities[i] = x; else st.activities.push(x); }, isNew ? 'Actividad agregada' : 'Actividad actualizada'); onClose(); };
    const del = () => UI.confirm({ title: 'Eliminar actividad', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => (st.activities = st.activities.filter((y) => y.id !== x.id)), 'Actividad eliminada'); onClose(); } });
    return html`<${Sheet} title=${isNew ? 'Nueva actividad' : 'Editar actividad'} onClose=${onClose} footer=${html`${!isNew && html`<button class="btn ghost danger-t" onClick=${del}>Eliminar</button>`}<button class="btn ghost" onClick=${onClose}>Cancelar</button><button class="btn primary" onClick=${save}>Guardar</button>`}>
      <div class="grid2"><${Field} label="Título" wide><${Text} value=${x.title} set=${(v) => setX({ ...x, title: v })} /><//>
        <${Field} label="Categoría"><${Sel} value=${x.category} set=${(v) => setX({ ...x, category: v })} options=${Object.entries(Mo.ACTIVITY_CATS).map(([k, v]) => [k, v.label])} /><//>
        <${Field} label="Fecha"><input class="in" type="date" value=${x.date} onInput=${(e) => setX({ ...x, date: e.target.value })} /><//>
        <${Field} label="Hora de inicio"><input class="in" type="time" value=${x.start} onInput=${(e) => setX({ ...x, start: e.target.value })} /><//>
        <${Field} label="Duración"><${Num} value=${x.duration} set=${(v) => setX({ ...x, duration: v })} suffix="min" /><//>
        <${Field} label="Pedido relacionado"><${Sel} value=${x.orderId} set=${(v) => setX({ ...x, orderId: v })} options=${[['', 'Ninguno'], ...s.orders.filter((o) => o.status !== 'cancelado').map((o) => [o.id, o.folio + ' · ' + o.clientName])]} /><//>
        <${Field} label="Equipo"><${Sel} value=${x.equipment || ''} set=${(v) => setX({ ...x, equipment: v })} options=${[['', 'No requiere equipo exclusivo'], ['horno', 'Horno']]} /><//></div>
      <${Toggle} value=${x.done} set=${(v) => setX({ ...x, done: v })} label="Completada" />
      ${x.date && html`<${Alerts} list=${O.dayLoad({ ...s, activities: s.activities.filter((y) => y.id !== x.id).concat([x]) }, x.date).alerts.map((t) => ({ tone: 'warning', text: t }))} />`}
    <//>`;
  }

  function Orders({ s }) {
    const [q, setQ] = useState(''); const [st, setSt] = useState('activos');
    const list = s.orders.filter((o) => (st === 'activos' ? !['entregado', 'cancelado'].includes(o.status) : st === 'todos' || o.status === st) && (o.folio + o.clientName + o.items.map((i) => i.name).join()).toLowerCase().includes(q.toLowerCase())).sort((a, b) => (a.deliveryAt || '').localeCompare(b.deliveryAt || ''));
    return html`<div><${Search} value=${q} set=${setQ} ph="Buscar pedido" /><${Chips} small value=${st} set=${setSt} options=${[['activos', 'Activos'], ['todos', 'Todos'], ...Object.entries(Mo.ORDER_STATUS).map(([k, v]) => [k, v.label])]} />
      ${list.length ? html`<ul class="list cardlist">${list.map((o) => { const r = F.orderResult(s, o); return html`<li><button class="li" onClick=${() => APP.go('orderDetail', { id: o.id })}><div><b>${o.folio} · ${o.clientName}</b><small class="muted">${o.items.map((i) => i.name).join(', ')} · ${UI.fd(o.deliveryAt, true)}</small><span class="row gap-s"><${UI.OStatus} st=${o.status} /><${Demo} x=${o} /></span></div><div class="r"><b class="num">${fm(r.totals.total)}</b>${r.balance > 0 ? html`<small class="num tx-fBalance">Saldo ${fm(r.balance)}</small>` : html`<small class="muted">Pagado</small>`}</div></button></li>`; })}</ul>` : html`<${Empty} icon="cake" text="No hay pedidos con este filtro." />`}</div>`;
  }

  UI.views.orderDetail = function OrderDetail({ p }) {
    const s = APP.s; const o = F.byId(s.orders, p.id);
    const [pay, setPay] = useState(false); const [fin, setFin] = useState(false); const [pdf, setPdf] = useState(null); const [act, setAct] = useState(null); const [chg, setChg] = useState(null); const [newCk, setNewCk] = useState('');
    if (!o) return html`<${Header} title="Pedido no encontrado" back=${APP.back} />`;
    const r = F.orderResult(s, o); const t = r.totals;
    const acts = s.activities.filter((a) => a.orderId === o.id).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const mut = (fn, msg) => APP.commit((st) => fn(F.byId(st.orders, o.id), st), msg);
    const plan = () => { const prop = O.planOrder(s, o); APP.commit((st) => { st.activities = st.activities.filter((a) => !(a.orderId === o.id && a.auto)); st.activities.push(...prop); const x = F.byId(st.orders, o.id); if (x.status === 'confirmado') x.status = 'programado'; x.history.push({ at: Mo.today(), text: 'Plan de producción generado (' + prop.length + ' actividades)' }); }, 'Plan generado: revisa y ajusta las actividades'); };
    const setStatus = (stt) => {
      const go = () => mut((x, st) => { x.status = stt; x.history.push({ at: Mo.today(), text: 'Estado: ' + Mo.ORDER_STATUS[stt].label }); if (stt === 'cancelado') { x.reserved = false; st.activities.forEach((a) => { if (a.orderId === x.id && !a.done) a.done = true; }); } }, 'Estado actualizado');
      if (stt === 'cancelado') return UI.confirm({ title: 'Cancelar pedido', text: 'Se liberan las reservas de inventario y se cierran sus actividades. Los pagos recibidos se conservan; registra devoluciones si aplican. Puedes registrar costos incurridos con «Finalizar».', danger: true, yes: 'Cancelar pedido', onYes: go });
      if (stt === 'entregado' && !(o.actual && o.actual.finalized)) { go(); return UI.confirm({ title: 'Pedido entregado', text: '¿Registrar ahora las cantidades y horas reales? Si no, se usarán los costos estimados.', yes: 'Registrar costos reales', cancel: 'Más tarde', onYes: () => setFin(true) }); }
      if (['confirmado', 'programado'].includes(stt) && !acts.length) { go(); return UI.confirm({ title: '¿Generar plan de producción?', text: 'Se proponen actividades hacia atrás desde la entrega (compras, elaboración, decoración y entrega). Podrás editarlas.', yes: 'Generar plan', onYes: plan }); }
      go();
    };
    const reserve = (v) => mut((x) => { x.reserved = v; x.history.push({ at: Mo.today(), text: v ? 'Insumos reservados' : 'Reserva liberada' }); }, v ? 'Insumos reservados' : 'Reserva liberada');
    const req = O.requirements(s, o); const stock = O.stockView(s);
    const missing = Object.entries(req).map(([id, q]) => { const v = stock.find((x) => x.ing.id === id); const avail = v ? v.available + (o.reserved && !o.consumed ? q : 0) : 0; return { ing: v && v.ing, q, short: Math.max(0, q - avail) }; }).filter((x) => x.ing);
    const cols = [['Concepto', 'Estimado', 'Real']];
    const cmp = [['Ingredientes', 'ingredients'], ['Otros variables', 'variable'], ['Mano de obra', 'labor'], ['Fijos asignados', 'fixed'], ['Costo total', 'totalCost'], ['Venta neta', 'net'], ['Ganancia', 'profit']];
    return html`<div>
      <${Header} title=${o.folio} sub=${o.clientName + (o.quoteId ? ' · desde ' + ((F.byId(s.quotes, o.quoteId) || {}).folio || 'cotización') : '')} back=${APP.back} actions=${html`<button class="iconbtn" aria-label="Editar pedido" onClick=${() => (o.consumed ? UI.toast('El pedido ya descontó inventario; registra cambios como gastos adicionales al finalizar', 'error') : APP.go('quoteWizard', { orderId: o.id }))}><${Icon} n="edit" /></button><button class="iconbtn" aria-label="Eliminar" onClick=${() => UI.confirm({ title: 'Eliminar ' + o.folio, text: 'Se eliminan el pedido, sus actividades y pagos. Para conservar el registro es mejor marcarlo como Cancelado.', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => { st.orders = st.orders.filter((x) => x.id !== o.id); st.activities = st.activities.filter((a) => a.orderId !== o.id); const q = st.quotes.find((q) => q.orderId === o.id); if (q) { q.orderId = null; q.status = 'aceptada'; } }, 'Pedido eliminado'); APP.back(); } })}><${Icon} n="trash" /></button>`} />
      <div class="row gap-s wrap"><${UI.OStatus} st=${o.status} /><${Demo} x=${o} />${o.reserved && html`<${UI.Badge} tone="info" icon="◫">Insumos reservados<//>`}${o.consumed && html`<${UI.Badge} tone="success" icon="✓">Inventario descontado<//>`}</div>
      ${p.justCreated && !acts.length && html`<div class="banner"><span>Pedido creado. ¿Planificamos la producción hacia atrás desde la entrega?</span><button class="btn sm primary" onClick=${plan}>Generar plan</button></div>`}
      <${Card} title="Estado del pedido"><${Chips} small value=${o.status} set=${setStatus} options=${Object.entries(Mo.ORDER_STATUS).map(([k, v]) => [k, v.label])} /><//>
      <${Card} title="Entrega" right=${html`<button class="btn sm ghost" onClick=${() => setChg(o.deliveryAt)}>Cambiar fecha</button>`}><p class="big cap">${UI.fd(o.deliveryAt, true)}</p>${o.client.address && html`<p class="muted">${o.client.address}</p>`}${o.client.phone && html`<p class="muted">Tel. ${o.client.phone}</p>`}<//>
      <${Card} title="Cobro" right=${html`<button class="btn sm primary" onClick=${() => setPay(true)}><${Icon} n="pay" s=${16} /> Registrar pago</button>`}>
        <${KV} rows=${[['Total', fm(t.total)], ['Anticipo requerido', fm(t.deposit)], ['Cobrado', fm(r.paid)], ['Saldo pendiente', fm(r.balance), 'strong']]} />
        ${r.paid < t.deposit && o.status !== 'cancelado' && html`<${Alerts} list=${[{ tone: 'warning', text: 'Anticipo pendiente: faltan ' + fm(t.deposit - r.paid) }]} />`}
        ${(o.payments || []).length ? html`<ul class="list">${o.payments.map((pp) => html`<li class="li static"><div><b>${pp.type === 'anticipo' ? 'Anticipo' : pp.type === 'devolucion' ? 'Devolución' : 'Pago'}</b><small class="muted">${UI.fd(pp.date)} · ${pp.method}</small></div><span class=${'num ' + (pp.type === 'devolucion' ? 'tx-loss' : '')}>${pp.type === 'devolucion' ? '−' : ''}${fm(pp.amount)}</span><button class="iconbtn" aria-label="Eliminar pago" onClick=${() => UI.confirm({ title: 'Eliminar pago', danger: true, yes: 'Eliminar', onYes: () => mut((x) => { x.payments = x.payments.filter((y) => y.id !== pp.id); x.history.push({ at: Mo.today(), text: 'Pago eliminado ' + fm(pp.amount) }); }, 'Pago eliminado') })}><${Icon} n="x" /></button></li>`)}</ul>` : html`<p class="muted small">Sin pagos registrados.</p>`}
      <//>
      <${Card} title="Productos y especificaciones">
        ${o.items.map((it, i) => html`<div class="prod-s"><div class="row between"><b>${it.name} × ${M.fmtNum(it.qty)}</b><span class="num">${fm(t.lines[i])}</span></div><small class="muted">${[it.description, it.size, it.flavor, it.filling, it.frosting, it.decor, it.notes].filter(Boolean).join(' · ')}</small>${(it.photos || []).length ? html`<div class="thumbs">${it.photos.map((ph) => html`<img src=${ph} alt="Referencia" />`)}</div>` : null}</div>`)}
        <div class="actions"><button class="btn sm" onClick=${() => setPdf('cliente')}>PDF para cliente</button><button class="btn sm ghost" onClick=${() => setPdf('interno')}>Presupuesto interno</button></div>
      <//>
      <${Card} title="Resultados: estimado vs. real" sub=${r.real ? 'Finalizado el ' + UI.fd(o.actual.finalizedAt) : 'Aún sin cerrar: se muestran los costos estimados'} right=${html`<button class="btn sm primary" onClick=${() => setFin(true)}>${r.real ? 'Editar cierre' : 'Finalizar pedido'}</button>`}>
        <table class="tbl"><thead><tr><th>Concepto</th><th class="r">Estimado</th><th class="r">Real</th><th class="r">Diferencia</th></tr></thead><tbody>
          ${cmp.map(([l, k]) => { const e = r.est[k], rv = r.real ? r.real[k] : null; return html`<tr class=${k === 'profit' || k === 'totalCost' ? 'strong' : ''}><td>${l}</td><td class="r num">${fm(e)}</td><td class="r num">${rv == null ? '—' : fm(rv)}</td><td class=${'r num ' + (rv != null && rv - e !== 0 ? ((k === 'profit' || k === 'net') === rv - e > 0 ? 'tx-gain' : 'tx-loss') : '')}>${rv == null ? '' : (rv - e > 0 ? '+' : '') + fm(rv - e)}</td></tr>`; })}
          <tr><td>Margen</td><td class="r num">${M.fmtPct(r.est.margin)}</td><td class="r num">${r.real ? M.fmtPct(r.real.margin) : '—'}</td><td></td></tr>
          <tr><td>Horas trabajadas</td><td class="r num">${M.fmtNum(r.est.laborMinutes / 60, 1)} h</td><td class="r num">${r.real ? M.fmtNum(r.real.laborMinutes / 60, 1) + ' h' : '—'}</td><td></td></tr>
        </tbody></table>
      <//>
      <${Card} title="Planificación" right=${html`<span class="row gap-s"><button class="btn sm ghost" onClick=${() => (acts.some((a) => a.auto) ? UI.confirm({ title: 'Regenerar plan', text: 'Las actividades automáticas de este pedido se reemplazan; las que agregaste a mano se conservan.', yes: 'Regenerar', onYes: plan }) : plan())}>Generar plan</button><button class="btn sm ghost" onClick=${() => setAct({ orderId: o.id, date: (o.deliveryAt || Mo.today()).slice(0, 10), title: '', category: 'preparacion' })}><${Icon} n="plus" s=${14} /></button></span>`}>
        ${acts.length ? html`<ul class="list">${acts.map((a) => html`<li class="ev-row" style=${`--ev:var(--${Mo.ACTIVITY_CATS[a.category].token})`}><label class="mini"><input type="checkbox" checked=${a.done} onChange=${(e) => APP.commit((st) => (F.byId(st.activities, a.id).done = e.target.checked))} aria-label="Hecha" /></label><button class="li" onClick=${() => setAct(a)}><div><b class=${a.done ? 'done' : ''}>${a.title}</b><small class="muted cap">${UI.fd(a.date, 'd')} · ${a.start || ''} · ${a.duration} min</small></div></button></li>`)}</ul>` : html`<p class="muted">Sin actividades. Genera el plan automático o agrégalas.</p>`}
      <//>
      <${Card} title="Checklist de producción">
        <ul class="checks">${(o.checklist || []).map((c) => html`<li><label><input type="checkbox" checked=${c.done} onChange=${(e) => mut((x) => (x.checklist.find((y) => y.id === c.id).done = e.target.checked))} /> <span class=${c.done ? 'done' : ''}>${c.text}</span></label><button class="iconbtn sm" aria-label="Quitar" onClick=${() => mut((x) => (x.checklist = x.checklist.filter((y) => y.id !== c.id)))}><${Icon} n="x" s=${14} /></button></li>`)}</ul>
        <div class="row gap"><${Text} value=${newCk} set=${setNewCk} placeholder="Nueva tarea" aria-label="Nueva tarea" /><button class="btn sm" onClick=${() => { if (newCk.trim()) { mut((x) => x.checklist.push({ id: Mo.uid('ck'), text: newCk.trim(), done: false })); setNewCk(''); } }}>Agregar</button></div>
      <//>
      <${Card} title="Insumos del pedido" right=${!o.consumed && o.status !== 'cancelado' && html`<button class="btn sm ghost" onClick=${() => reserve(!o.reserved)}>${o.reserved ? 'Liberar reserva' : 'Reservar insumos'}</button>`}>
        <table class="tbl"><thead><tr><th>Insumo</th><th class="r">Necesario</th><th class="r">Falta</th></tr></thead><tbody>${missing.map((m) => html`<tr><td>${m.ing.name}</td><td class="r num">${M.fmtNum(m.q, 0)} ${O.baseUnit(m.ing)}</td><td class=${'r num ' + (m.short > 0 ? 'tx-loss' : 'tx-gain')}>${m.short > 0 ? M.fmtNum(m.short, 0) + ' ' + O.baseUnit(m.ing) : '✓'}</td></tr>`)}</tbody></table>
        <p class="muted small">Reservar aparta las cantidades sin descontarlas. El consumo se descuenta una sola vez al finalizar.</p>
      <//>
      <${Card} title="Historial"><ul class="hist">${(o.history || []).slice().reverse().map((h) => html`<li><small class="muted">${UI.fd(h.at)}</small> ${h.text}</li>`)}</ul><//>
      ${pay && html`<${UI.PayForm} order=${o} onClose=${() => setPay(false)} />`}
      ${fin && html`<${Finalize} o=${o} onClose=${() => setFin(false)} />`}
      ${pdf && html`<${UI.PdfSheet} deal=${o} mode=${pdf} onClose=${() => setPdf(null)} />`}
      ${act && html`<${ActivityForm} a=${act} onClose=${() => setAct(null)} />`}
      ${chg && html`<${Sheet} title="Cambiar fecha de entrega" onClose=${() => setChg(null)} footer=${html`<button class="btn ghost" onClick=${() => setChg(null)}>Cancelar</button><button class="btn primary" onClick=${() => { const d = Math.round((new Date(chg.slice(0, 10) + 'T12:00') - new Date(o.deliveryAt.slice(0, 10) + 'T12:00')) / 864e5); APP.commit((st) => { const x = F.byId(st.orders, o.id); x.deliveryAt = chg; x.history.push({ at: Mo.today(), text: 'Entrega reprogramada a ' + chg }); st.activities.forEach((a) => { if (a.orderId === o.id && !a.done) a.date = Mo.addDays(a.date, d); }); }, 'Entrega y actividades reprogramadas'); setChg(null); }}>Guardar</button>`}>
        <${Field} label="Nueva fecha y hora"><input class="in" type="datetime-local" value=${chg} onInput=${(e) => setChg(e.target.value)} /><//><p class="muted small">Las actividades pendientes del pedido se moverán los mismos días para mantener el calendario coherente.</p><//>`}
    </div>`;
  };

  function Finalize({ o, onClose }) {
    const s = APP.s; const t = F.dealTotals(o); const a = o.actual || {};
    const [x, setX] = useState({ ingredients: a.ingredients ?? t.ingredients, variable: a.variable ?? t.variable - t.commission, laborMinutes: a.laborMinutes ?? t.laborMinutes, extras: clone(a.extras || []), consume: !o.consumed, markDelivered: o.status !== 'cancelado' && o.status !== 'entregado' });
    const req = O.requirements(s, o);
    const [qty, setQty] = useState(() => Object.fromEntries(Object.entries(req).map(([k, v]) => [k, Math.round(v)])));
    const recalcIng = () => { let c = 0; for (const id in qty) { const ing = F.byId(s.ingredients, id); if (ing) c += M.round(qty[id] * F.unitCost(ing)); } setX({ ...x, ingredients: c }); };
    const save = () => APP.commit((st) => {
      const od = F.byId(st.orders, o.id);
      od.actual = { finalized: true, finalizedAt: Mo.today(), ingredients: x.ingredients, variable: x.variable, laborMinutes: x.laborMinutes, extras: x.extras.filter((e) => e.amount > 0) };
      if (x.consume && !od.consumed) O.consumeOrder(st, od, qty);
      if (x.markDelivered) od.status = 'entregado';
      od.history.push({ at: Mo.today(), text: 'Pedido finalizado con costos reales' });
      onClose();
    }, 'Pedido finalizado');
    return html`<${Sheet} title=${'Finalizar ' + o.folio} onClose=${onClose} footer=${html`<button class="btn ghost" onClick=${onClose}>Cancelar</button><button class="btn primary" onClick=${save}>Guardar cierre</button>`}>
      <p class="muted small">Registra lo que realmente se usó. Si no cambias nada, se usa lo estimado.</p>
      ${!o.consumed && html`<details open><summary>Cantidades reales de ingredientes</summary><table class="tbl"><tbody>${Object.keys(qty).map((id) => { const ing = F.byId(s.ingredients, id); return ing && html`<tr><td>${ing.name}</td><td class="r"><${Num} value=${qty[id]} set=${(v) => setQty({ ...qty, [id]: Number(v) || 0 })} suffix=${O.baseUnit(ing)} aria-label=${'Cantidad real de ' + ing.name} /></td></tr>`; })}</tbody></table><button class="btn sm ghost" onClick=${recalcIng}>Calcular costo con estas cantidades (precios actuales)</button></details>`}
      <div class="grid2"><${Field} label="Costo real de ingredientes"><${Money} value=${x.ingredients} set=${(v) => setX({ ...x, ingredients: v })} /><//>
      <${Field} label="Otros costos variables reales"><${Money} value=${x.variable} set=${(v) => setX({ ...x, variable: v })} /><//>
      <${Field} label="Horas reales trabajadas" hint=${'Estimado: ' + M.fmtNum(t.laborMinutes / 60, 1) + ' h'}><${Num} value=${Math.round((x.laborMinutes / 60) * 100) / 100} set=${(v) => setX({ ...x, laborMinutes: Math.round((Number(v) || 0) * 60) })} suffix="h" /><//></div>
      <h4>Gastos inesperados</h4>
      ${x.extras.map((e, i) => html`<div class="item-row"><${Text} value=${e.name} set=${(v) => { const a2 = clone(x.extras); a2[i].name = v; setX({ ...x, extras: a2 }); }} aria-label="Concepto" /><${Money} value=${e.amount} set=${(v) => { const a2 = clone(x.extras); a2[i].amount = v; setX({ ...x, extras: a2 }); }} aria-label="Importe" /><button class="iconbtn" aria-label="Quitar" onClick=${() => setX({ ...x, extras: x.extras.filter((_, j) => j !== i) })}><${Icon} n="x" /></button></div>`)}
      <button class="btn ghost sm" onClick=${() => setX({ ...x, extras: [...x.extras, { name: '', amount: 0 }] })}><${Icon} n="plus" s=${14} /> Agregar gasto</button>
      ${!o.consumed ? html`<${Toggle} value=${x.consume} set=${(v) => setX({ ...x, consume: v })} label="Descontar estas cantidades del inventario (una sola vez)" />` : html`<p class="small tx-success">✓ El inventario de este pedido ya se descontó; no se descontará de nuevo.</p>`}
      ${o.status !== 'cancelado' && o.status !== 'entregado' && html`<${Toggle} value=${x.markDelivered} set=${(v) => setX({ ...x, markDelivered: v })} label="Marcar como entregado" />`}
      ${o.status === 'cancelado' && html`<p class="small tx-warning">Pedido cancelado: el ingreso será lo cobrado y no devuelto; los costos registrados se reportan como pérdida real.</p>`}
    <//>`;
  }
})();
