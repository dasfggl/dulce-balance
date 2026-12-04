/* Dulce Balance · ui/quotes.js — Cotizaciones: lista, asistente de 5 pasos (también para pedidos), detalle, PDF. */
(function () {
  const { html, useState, useEffect, useRef, Icon, Card, Header, fm, Chips, Field, Text, Area, Money, Num, Sel, Search, Empty, Demo, Alerts, KV, clone, Toggle, Seg, Sheet } = UI;
  const { finance: F, models: Mo, ops: O, money: M } = DB;

  UI.views.quotes = function Quotes() {
    const s = APP.s;
    const [q, setQ] = useState(''); const [st, setSt] = useState('todas');
    const list = s.quotes.filter((x) => (st === 'todas' || x.status === st) && (x.folio + ' ' + x.clientName + ' ' + x.items.map((i) => i.name).join(' ')).toLowerCase().includes(q.toLowerCase())).sort((a, b) => (b.issueDate + b.folio).localeCompare(a.issueDate + a.folio));
    return html`<div>
      <${Header} title="Cotizaciones" sub=${s.quotes.length + ' en total'} actions=${html`<button class="btn primary sm" onClick=${() => APP.go('quoteWizard', {})}><${Icon} n="plus" s=${16} /> Nueva</button>`} />
      <${Search} value=${q} set=${setQ} ph="Buscar por folio, cliente o producto" />
      <${Chips} small value=${st} set=${setSt} options=${[['todas', 'Todas'], ...Object.entries(Mo.QUOTE_STATUS).map(([k, v]) => [k, v.label])]} />
      ${list.length ? html`<ul class="list cardlist">${list.map((x) => { const t = F.dealTotals(x); return html`<li><button class="li" onClick=${() => APP.go('quoteDetail', { id: x.id })}>
        <div><b>${x.folio}${x.revision > 1 ? ' · rev. ' + x.revision : ''} · ${x.clientName || 'Sin cliente'}</b><small class="muted">${x.items.map((i) => i.name).join(', ') || 'Sin productos'} · emitida ${UI.fd(x.issueDate)}</small><span class="row gap-s"><${UI.QStatus} st=${x.status} /><${Demo} x=${x} /></span></div>
        <div class="r"><b class="num">${fm(t.total)}</b><small class=${'num ' + (t.profit < 0 ? 'tx-loss' : 'muted')}>${M.fmtPct(t.margin)} margen</small></div></button></li>`; })}</ul>`
        : html`<${Empty} icon="doc" text="No hay cotizaciones con este filtro." action=${html`<button class="btn primary" onClick=${() => APP.go('quoteWizard', {})}>Crear cotización</button>`} />`}
    </div>`;
  };

  /* ---------- Asistente ---------- */
  UI.views.quoteWizard = function Wizard({ p }) {
    const s = APP.s;
    const asOrder = !!p.asOrder || !!p.orderId;
    const init = () => {
      if (p.draft) return clone(p.draft);
      if (p.id) return clone(F.byId(s.quotes, p.id));
      if (p.orderId) return clone(F.byId(s.orders, p.orderId));
      const d = { ...Mo.newDeal(s.settings), clientId: '', client: { name: '', phone: '', email: '', address: '' }, clientName: '', eventType: '', eventDate: '', deliveryAt: Mo.addDays(Mo.today(), 7) + 'T12:00', notes: '', validityDays: s.settings.quoteValidityDays, saveClient: true };
      if (p.recipeId) { const r = F.byId(s.recipes, p.recipeId); d.items.push({ ...Mo.newItem(), recipeId: r.id, name: r.name, qty: r.yieldQty }); }
      F.snapshotDeal(s, d); d.items.forEach((it) => (it.unitPrice = F.suggestItemPrice(s, d, it)));
      return d;
    };
    const [d, setD] = useState(init);
    const [step, setStep] = useState(1);
    const [err, setErr] = useState('');
    const frozen = !!d.status && d.status !== 'borrador' && !asOrder;
    const upd = (fn, resnap) => { const x = clone(d); fn(x); if (resnap) { F.snapshotDeal(s, x); x.items.forEach((it) => { if (!it.priceManual) it.unitPrice = F.suggestItemPrice(s, x, it); }); } setD(x); };
    const t = F.dealTotals(d);
    const alerts = F.dealAlerts(s, d, t);
    const avail = d.deliveryAt ? O.checkAvailability(s, d.deliveryAt.slice(0, 10), t.laborMinutes) : null;
    const STEPS = ['Cliente', 'Productos', 'Costos', 'Precio', asOrder ? 'Confirmar' : 'Emisión'];
    const validate = (n) => {
      if (n === 1 && !(d.clientId || d.client.name.trim())) return 'Escribe el nombre del cliente o elige uno existente.';
      if (n === 1 && !d.deliveryAt) return 'Indica la fecha de entrega.';
      if (n === 2 && !d.items.length) return 'Agrega al menos un producto.';
      if (n === 2 && d.items.some((i) => !(i.qty > 0))) return 'Todas las cantidades deben ser mayores que cero.';
      if (n === 4 && (d.marginTarget >= 100 || d.marginTarget < 0)) return 'El margen objetivo debe estar entre 0 y 99%.';
      if (n === 4 && d.items.some((i) => !(i.unitPrice >= 0))) return 'Revisa los precios unitarios.';
      return '';
    };
    const next = () => { const e = validate(step); setErr(e); if (!e) { setStep(step + 1); scrollTo(0, 0); } };
    const save = (status) => {
      for (let i = 1; i <= 4; i++) { const e = validate(i); if (e) { setStep(i); setErr(e); return; } }
      const doSave = () => APP.commit((st) => {
        const x = clone(d);
        if (!x.clientId && x.saveClient && x.client.name.trim()) { const c = { ...Mo.newClient(), ...x.client }; st.clients.push(c); x.clientId = c.id; }
        if (x.clientId) { const c = F.byId(st.clients, x.clientId); if (c) { x.client = { name: c.name, phone: c.phone, email: c.email, address: c.address }; } }
        x.clientName = x.client.name; delete x.saveClient;
        if (asOrder) {
          if (x.id && F.byId(st.orders, x.id)) { const i = st.orders.findIndex((o) => o.id === x.id); x.history.push({ at: Mo.today(), text: 'Pedido modificado' }); st.orders[i] = x; APP.replace('orderDetail', { id: x.id }); return; }
          st.seq.order++;
          Object.assign(x, { id: Mo.uid('o'), folio: Mo.folio('PED', st.seq.order), status, createdAt: Mo.today(), issueDate: Mo.today(), payments: [], checklist: UI.defaultChecklist(), reserved: false, consumed: false, history: [{ at: Mo.today(), text: 'Pedido creado manualmente' }] });
          st.orders.push(x); APP.replace('orderDetail', { id: x.id, justCreated: true });
        } else {
          x.status = status; x.validUntil = Mo.addDays(x.issueDate || Mo.today(), Number(x.validityDays) || 15);
          if (x.id && F.byId(st.quotes, x.id)) { const i = st.quotes.findIndex((q) => q.id === x.id); x.history.push({ at: Mo.today(), text: 'Editada (' + Mo.QUOTE_STATUS[status].label + ')' }); st.quotes[i] = x; }
          else { if (!x.parentId) st.seq.quote++; Object.assign(x, { id: Mo.uid('q'), folio: x.parentId ? x.folio : Mo.folio('COT', st.seq.quote), revision: x.revision || 1, issueDate: Mo.today(), history: [...(x.history || []), { at: Mo.today(), text: x.parentId ? 'Revisión ' + x.revision + ' creada' : 'Cotización creada' }] }); x.validUntil = Mo.addDays(x.issueDate, Number(x.validityDays) || 15); st.quotes.push(x); }
          APP.replace('quoteDetail', { id: x.id });
        }
      }, asOrder ? 'Pedido guardado' : 'Cotización guardada');
      if (t.profit < 0) UI.confirm({ title: 'Este documento genera pérdida', text: `La ganancia estimada es ${fm(t.profit)}. ¿Guardar de todas formas?`, yes: 'Guardar con pérdida', danger: true, onYes: doSave });
      else doSave();
    };
    const clientOpts = [['', '— Cliente nuevo —'], ...s.clients.map((c) => [c.id, c.name])];

    const s1 = () => html`<${Card} title="1. Información del cliente">
      <${Field} label="Cliente"><${Sel} value=${d.clientId} set=${(v) => upd((x) => { x.clientId = v; const c = F.byId(s.clients, v); x.client = c ? { name: c.name, phone: c.phone, email: c.email, address: c.address } : { name: '', phone: '', email: '', address: '' }; })} options=${clientOpts} /><//>
      ${d.clientId && (() => { const c = F.byId(s.clients, d.clientId); return c && c.allergies ? html`<${Alerts} list=${[{ tone: 'warning', text: 'Alergias declaradas: ' + c.allergies }]} />` : null; })()}
      <div class="grid2">
        <${Field} label="Nombre"><${Text} value=${d.client.name} set=${(v) => upd((x) => (x.client.name = v))} disabled=${!!d.clientId} /><//>
        <${Field} label="Teléfono"><${Text} type="tel" value=${d.client.phone} set=${(v) => upd((x) => (x.client.phone = v))} disabled=${!!d.clientId} /><//>
        <${Field} label="Correo electrónico"><${Text} type="email" value=${d.client.email} set=${(v) => upd((x) => (x.client.email = v))} disabled=${!!d.clientId} /><//>
        <${Field} label="Dirección"><${Text} value=${d.client.address} set=${(v) => upd((x) => (x.client.address = v))} disabled=${!!d.clientId} /><//>
        <${Field} label="Tipo de evento"><${Text} value=${d.eventType} set=${(v) => upd((x) => (x.eventType = v))} list="evt" placeholder="Cumpleaños, boda…" /><datalist id="evt">${['Cumpleaños', 'Boda', 'XV años', 'Bautizo', 'Baby shower', 'Graduación', 'Evento corporativo', 'Aniversario'].map((e) => html`<option value=${e} />`)}</datalist><//>
        <${Field} label="Fecha del evento"><input class="in" type="date" value=${d.eventDate} onInput=${(e) => upd((x) => (x.eventDate = e.target.value))} /><//>
        <${Field} label="Fecha y hora de entrega"><input class="in" type="datetime-local" value=${d.deliveryAt} onInput=${(e) => upd((x) => (x.deliveryAt = e.target.value))} /><//>
      </div>
      ${!d.clientId && html`<${Toggle} value=${d.saveClient} set=${(v) => upd((x) => (x.saveClient = v))} label="Guardar en mi lista de clientes" />`}
      ${avail && html`<div class=${'avail ' + (avail.ok ? 'ok' : 'bad')}><b>${avail.ok ? '✓ Disponibilidad: hay capacidad' : '! Disponibilidad limitada'}</b>${avail.msgs.map((m) => html`<small>${m}</small>`)}</div>`}
    <//>`;

    const s2 = () => html`<${Card} title="2. Productos" sub="Puedes incluir varios productos en un mismo documento">
      ${d.items.map((it, i) => { const r = F.byId(s.recipes, it.recipeId); return html`<div class="prod">
        <div class="row between"><b>Producto ${i + 1}</b><button class="iconbtn" aria-label="Quitar producto" onClick=${() => upd((x) => x.items.splice(i, 1), true)}><${Icon} n="trash" /></button></div>
        <div class="grid2">
          <${Field} label="Receta base"><${Sel} value=${it.recipeId} set=${(v) => upd((x) => { const rr = F.byId(s.recipes, v); x.items[i].recipeId = v; if (rr) { x.items[i].name = rr.name; x.items[i].qty = rr.yieldQty; } else x.items[i].cost = null; x.items[i].priceManual = false; }, true)} options=${[['', 'Sin receta (costo manual)'], ...s.recipes.map((r) => [r.id, r.name])]} /><//>
          <${Field} label="Producto (como lo verá el cliente)"><${Text} value=${it.name} set=${(v) => upd((x) => (x.items[i].name = v))} /><//>
          <${Field} label=${'Cantidad' + (r ? ' (' + r.yieldUnit + '; receta rinde ' + r.yieldQty + ')' : '')}><${Num} value=${it.qty} set=${(v) => upd((x) => (x.items[i].qty = v), true)} /><//>
          <${Field} label="Tamaño"><${Text} value=${it.size} set=${(v) => upd((x) => (x.items[i].size = v))} /><//>
          <${Field} label="Sabor"><${Text} value=${it.flavor} set=${(v) => upd((x) => (x.items[i].flavor = v))} /><//>
          <${Field} label="Relleno"><${Text} value=${it.filling} set=${(v) => upd((x) => (x.items[i].filling = v))} /><//>
          <${Field} label="Cobertura"><${Text} value=${it.frosting} set=${(v) => upd((x) => (x.items[i].frosting = v))} /><//>
          <${Field} label="Decoraciones"><${Text} value=${it.decor} set=${(v) => upd((x) => (x.items[i].decor = v))} /><//>
          <${Field} label="Descripción" wide><${Text} value=${it.description} set=${(v) => upd((x) => (x.items[i].description = v))} /><//>
          <${Field} label="Instrucciones especiales" wide><${Area} value=${it.notes} set=${(v) => upd((x) => (x.items[i].notes = v))} rows="2" /><//>
        </div>
        ${!r && html`<div class="grid2"><${Field} label="Costo directo manual (total)" hint="Sin receta, captura el costo estimado"><${Money} value=${it.cost ? it.cost.ingredients : 0} set=${(v) => upd((x) => (x.items[i].cost = { ingredients: v, variable: 0, labor: 0, laborMinutes: 0, units: x.items[i].qty, unit: 'pz', manual: true }))} /><//></div>`}
        <div class="thumbs">${(it.photos || []).map((ph, j) => html`<span><img src=${ph} alt="Referencia" /><button class="iconbtn sm" aria-label="Quitar foto" onClick=${() => upd((x) => x.items[i].photos.splice(j, 1))}><${Icon} n="x" s=${14} /></button></span>`)}
          <label class="btn ghost sm"><${Icon} n="plus" s=${16} /> Foto de referencia<input type="file" accept="image/*" multiple hidden onChange=${async (e) => { const fs = [...e.target.files]; const imgs = []; for (const f of fs) { const im = await UI.shrinkImage(f, 700); if (im) imgs.push(im); } upd((x) => (x.items[i].photos = [...(x.items[i].photos || []), ...imgs])); }} /></label></div>
      </div>`; })}
      <button class="btn" onClick=${() => upd((x) => x.items.push({ ...Mo.newItem() }), true)}><${Icon} n="plus" s=${16} /> Agregar producto</button>
    <//>`;

    const s3 = () => html`<${Card} title="3. Desglose de costos" sub=${d.snapshotAt ? 'Costos tomados el ' + UI.fd(d.snapshotAt.slice(0, 10)) : ''} right=${!frozen && html`<button class="btn sm ghost" onClick=${() => upd(() => {}, true)}>Recalcular con costos actuales</button>`}>
      <table class="tbl"><thead><tr><th>Producto</th><th class="r">Insumos</th><th class="r">Otros var.</th><th class="r">M. de obra</th></tr></thead><tbody>
        ${d.items.map((it) => html`<tr><td>${it.name} × ${M.fmtNum(it.qty)}</td><td class="r num">${fm(it.cost ? it.cost.ingredients : 0)}</td><td class="r num">${fm(it.cost ? it.cost.variable : 0)}</td><td class="r num">${fm(it.cost ? it.cost.labor : 0)}</td></tr>`)}
      </tbody></table>
      <h4>Conceptos personalizados</h4>
      ${(d.extras || []).map((e, i) => html`<div class="item-row"><${Text} value=${e.name} set=${(v) => upd((x) => (x.extras[i].name = v))} aria-label="Concepto" placeholder="Concepto" /><${Money} value=${e.amount} set=${(v) => upd((x) => (x.extras[i].amount = v))} aria-label="Importe" /><${Sel} value=${e.kind} set=${(v) => upd((x) => (x.extras[i].kind = v))} options=${[['costo', 'Costo interno'], ['cobro', 'Cargo al cliente']]} aria-label="Tipo" /><button class="iconbtn" aria-label="Quitar" onClick=${() => upd((x) => x.extras.splice(i, 1))}><${Icon} n="x" /></button></div>`)}
      <button class="btn ghost sm" onClick=${() => upd((x) => x.extras.push({ id: Mo.uid('ex'), name: '', amount: 0, kind: 'costo' }))}><${Icon} n="plus" s=${16} /> Agregar concepto</button>
      <${KV} rows=${[['Ingredientes', fm(t.ingredients)], ['Otros costos variables (incluye comisión ' + (d.commissionPct || 0) + '%)', fm(t.variable)], ['Mano de obra (' + M.fmtNum(t.laborMinutes / 60, 1) + ' h)', fm(t.labor)], ['Costos fijos asignados', fm(t.fixed)], ['Costo total', fm(t.totalCost), 'strong']]} />
    <//>`;

    const s4 = () => html`<${Card} title="4. Precio de venta">
      <div class="grid2"><${Field} label="Margen objetivo" hint="Ganancia ÷ precio neto"><${Num} value=${d.marginTarget} set=${(v) => upd((x) => (x.marginTarget = v), true)} suffix="%" /><//>
      <div class="field"><label>Precio sugerido (neto)</label><b class="num big">${fm(t.suggestedNet)}</b><small class="muted">Mínimo aceptable: ${fm(t.minNet)}</small></div></div>
      ${d.items.map((it, i) => { const sug = F.suggestItemPrice(s, d, it); return html`<div class="item-row"><div class="grow"><b>${it.name}</b><small class="muted">Sugerido ${fm(sug)} c/u · costo directo ${fm(F.itemCostTotal(it))}</small></div>
        <${Field} label="Precio unitario"><${Money} value=${it.unitPrice} set=${(v) => upd((x) => { x.items[i].unitPrice = v; x.items[i].priceManual = true; })} /><//>
        ${it.priceManual && html`<button class="btn sm ghost" onClick=${() => upd((x) => { x.items[i].priceManual = false; x.items[i].unitPrice = sug; })}>Usar sugerido</button>`}</div>`; })}
      <div class="grid3">
        <${Field} label="Descuento"><div class="row gap-s"><${Num} value=${d.discount.value} set=${(v) => upd((x) => (x.discount.value = v))} /><${Sel} value=${d.discount.type} set=${(v) => upd((x) => (x.discount.type = v))} options=${[['pct', '%'], ['amt', '$ (centavos)']]} aria-label="Tipo de descuento" /></div><//>
        <${Field} label="Recargo por urgencia"><${Num} value=${d.urgencyPct} set=${(v) => upd((x) => (x.urgencyPct = v))} suffix="%" /><//>
        <${Field} label="Recargo por personalización"><${Num} value=${d.customPct} set=${(v) => upd((x) => (x.customPct = v))} suffix="%" /><//>
        <${Field} label="Envío cobrado"><${Money} value=${d.shipping} set=${(v) => upd((x) => (x.shipping = v))} /><//>
        <${Field} label="Anticipo"><${Num} value=${d.depositPct} set=${(v) => upd((x) => { x.depositPct = v; x.depositAmount = null; })} suffix="%" /><//>
        <div class="field"><label>Impuestos</label><${Toggle} value=${d.applyTax} set=${(v) => upd((x) => (x.applyTax = v), true)} label=${'Cobrar IVA ' + d.taxRate + '%'} /></div>
      </div>
      ${d.discount.type === 'amt' && html`<p class="muted small">Descuento fijo: ${fm(d.discount.value)} (captúralo en centavos: 5000 = $50.00)</p>`}
      <${KV} rows=${[['Subtotal', fm(t.subtotal)], t.urgency && ['Urgencia', fm(t.urgency)], t.custom && ['Personalización', fm(t.custom)], t.discount && ['Descuento', '−' + fm(t.discount)], t.shipping && ['Envío', fm(t.shipping)], ['Precio neto (ingreso del negocio)', fm(t.net), 'strong'], t.tax && ['IVA trasladado (no es ingreso)', fm(t.tax)], ['Total a cobrar', fm(t.total), 'strong'], ['Anticipo', fm(t.deposit)], ['Saldo pendiente', fm(t.total - t.deposit)], ['Ganancia estimada', fm(t.profit), t.profit < 0 ? 'loss' : 'gain'], ['Margen de utilidad', M.fmtPct(t.margin)]]} />
      <${Alerts} list=${alerts} />
    <//>`;

    const s5 = () => html`<${Card} title=${asOrder ? '5. Confirmar pedido' : '5. Emisión'}>
      ${!asOrder && html`<${Field} label="Vigencia (días)"><${Num} value=${d.validityDays} set=${(v) => upd((x) => (x.validityDays = v))} suffix="días" /><//>`}
      <${Field} label="Observaciones para el cliente"><${Area} value=${d.notes} set=${(v) => upd((x) => (x.notes = v))} /><//>
      <${KV} rows=${[['Cliente', d.client.name || '—'], ['Entrega', UI.fd(d.deliveryAt, true)], ['Productos', d.items.length], ['Total', fm(t.total), 'strong'], ['Ganancia estimada', fm(t.profit)]]} />
      ${avail && !avail.ok && html`<${Alerts} list=${avail.msgs.map((m) => ({ tone: 'warning', text: m }))} />`}
      <div class="stack">${asOrder ? (d.status && p.orderId ? html`<button class="btn primary" onClick=${() => save(d.status)}>Guardar cambios del pedido</button>` : html`
        <button class="btn primary" onClick=${() => save(t.deposit > 0 ? 'pend_anticipo' : 'confirmado')}>${t.deposit > 0 ? 'Crear pedido (pendiente de anticipo)' : 'Crear pedido confirmado'}</button>
        <button class="btn" onClick=${() => save('confirmado')}>Crear como confirmado</button><button class="btn ghost" onClick=${() => save('pend_confirmacion')}>Crear pendiente de confirmación</button>`) : html`
        <button class="btn primary" onClick=${() => save('enviada')}>Guardar como enviada</button>
        <button class="btn" onClick=${() => save('pendiente')}>Guardar como pendiente de respuesta</button>
        <button class="btn ghost" onClick=${() => save('borrador')}>Guardar borrador</button>`}</div>
      <p class="muted small">${asOrder ? 'Al guardar, los costos quedan congelados en el pedido.' : 'Al guardar, los costos y precios quedan congelados en la cotización: cambios futuros en insumos no la modifican. Después podrás ver y descargar el PDF.'}</p>
    <//>`;

    return html`<div>
      <${Header} title=${(asOrder ? (p.orderId ? 'Editar pedido ' + d.folio : 'Nuevo pedido') : d.parentId ? 'Revisión ' + d.revision + ' de ' + d.folio : p.id ? 'Editar ' + d.folio : 'Nueva cotización')} back=${APP.back} />
      <ol class="stepper">${STEPS.map((l, i) => html`<li class=${i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}><button onClick=${() => { const e = validate(Math.min(step, i)); if (i + 1 < step || !e) setStep(i + 1); else setErr(e); }}><span>${i + 1 < step ? '✓' : i + 1}</span>${l}</button></li>`)}</ol>
      ${err && html`<p class="err" role="alert">${err}</p>`}
      ${[s1, s2, s3, s4, s5][step - 1]()}
      <div class="wiz-f"><span class="num"><small class="muted">Total</small> <b>${fm(t.total)}</b> <small class=${t.profit < 0 ? 'tx-loss' : 'muted'}>${M.fmtPct(t.margin)}</small></span><span class="row gap">${step > 1 && html`<button class="btn ghost" onClick=${() => setStep(step - 1)}>Atrás</button>`}${step < 5 && html`<button class="btn primary" onClick=${next}>Siguiente</button>`}</span></div>
    </div>`;
  };

  UI.defaultChecklist = () => ['Confirmar diseño con el cliente', 'Comprar insumos', 'Hornear', 'Decorar', 'Empacar y entregar'].map((text, i) => ({ id: 'c' + i, text, done: false }));

  /** Convierte una cotización en pedido sin recapturar información. */
  UI.convertQuote = (qId) => {
    const s = APP.s; const q = F.byId(s.quotes, qId);
    if (q.orderId && F.byId(s.orders, q.orderId)) return UI.toast('Esta cotización ya se convirtió en el pedido ' + F.byId(s.orders, q.orderId).folio, 'error');
    const t = F.dealTotals(q); const av = O.checkAvailability(s, (q.deliveryAt || '').slice(0, 10), t.laborMinutes);
    UI.confirm({ title: 'Convertir ' + q.folio + ' en pedido', text: 'Se copian cliente, productos, precios y costos congelados. La cotización quedará como «Convertida en pedido».', list: av.ok ? null : av.msgs, yes: 'Convertir', onYes: () => {
      let newId;
      APP.commit((st) => {
        const qq = F.byId(st.quotes, qId); st.seq.order++;
        const o = { ...clone(qq), id: Mo.uid('o'), folio: Mo.folio('PED', st.seq.order), quoteId: qq.id, status: t.deposit > 0 ? 'pend_anticipo' : 'confirmado', createdAt: Mo.today(), payments: [], checklist: UI.defaultChecklist(), reserved: false, consumed: false, history: [{ at: Mo.today(), text: 'Creado desde ' + qq.folio }] };
        delete o.demo; delete o.validUntil;
        qq.status = 'convertida'; qq.orderId = o.id; qq.history.push({ at: Mo.today(), text: 'Convertida en pedido ' + o.folio });
        st.orders.push(o); newId = o.id;
      }, 'Pedido creado');
      APP.tab('agenda', 'orderDetail', { id: newId, justCreated: true });
    } });
  };

  UI.views.quoteDetail = function QuoteDetail({ p }) {
    const s = APP.s; const q = F.byId(s.quotes, p.id);
    const [pdf, setPdf] = useState(null);
    if (!q) return html`<${Header} title="Cotización no encontrada" back=${APP.back} />`;
    const t = F.dealTotals(q);
    const family = s.quotes.filter((x) => x.folio === q.folio).sort((a, b) => a.revision - b.revision);
    const setStatus = (st) => APP.commit((x) => { const qq = F.byId(x.quotes, q.id); qq.status = st; qq.history.push({ at: Mo.today(), text: 'Estado: ' + Mo.QUOTE_STATUS[st].label }); }, 'Estado actualizado');
    const duplicate = () => { let id; APP.commit((st) => { st.seq.quote++; const c = { ...clone(q), id: Mo.uid('q'), folio: Mo.folio('COT', st.seq.quote), revision: 1, parentId: null, status: 'borrador', orderId: null, issueDate: Mo.today(), validUntil: Mo.addDays(Mo.today(), st.settings.quoteValidityDays), history: [{ at: Mo.today(), text: 'Duplicada de ' + q.folio }] }; delete c.demo; F.snapshotDeal(st, c); st.quotes.push(c); id = c.id; }, 'Cotización duplicada con costos actuales'); APP.replace('quoteDetail', { id }); };
    const revise = () => { const c = { ...clone(q), id: undefined, revision: Math.max(...family.map((f) => f.revision)) + 1, parentId: q.id, status: 'borrador', orderId: null }; delete c.demo; F.snapshotDeal(s, c); APP.go('quoteWizard', { draft: c }); };
    const del = () => UI.confirm({ title: 'Eliminar ' + q.folio, text: q.orderId ? 'El pedido derivado se conserva.' : 'Esta acción no se puede deshacer.', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => (st.quotes = st.quotes.filter((x) => x.id !== q.id)), 'Cotización eliminada'); APP.back(); } });
    const msg = () => `Hola ${q.client.name}, te comparto la cotización ${q.folio} de ${s.settings.business.name}:\n` + q.items.map((it, i) => `• ${it.name} × ${M.fmtNum(it.qty)}: ${fm(t.lines[i])}`).join('\n') + `\nTotal: ${fm(t.total)}\nAnticipo: ${fm(t.deposit)}\nEntrega: ${UI.fd(q.deliveryAt, true)}\nVigencia: ${UI.fd(q.validUntil)}`;
    const order = q.orderId && F.byId(s.orders, q.orderId);
    return html`<div>
      <${Header} title=${q.folio + (q.revision > 1 ? ' · rev. ' + q.revision : '')} sub=${q.clientName} back=${APP.back} actions=${html`<button class="iconbtn" aria-label="Eliminar" onClick=${del}><${Icon} n="trash" /></button>`} />
      <div class="row gap-s wrap"><${UI.QStatus} st=${q.status} /><${Demo} x=${q} /><small class="muted">Emitida ${UI.fd(q.issueDate)} · vigente hasta ${UI.fd(q.validUntil)}</small></div>
      <div class="actions">
        <button class="btn primary" onClick=${() => setPdf('cliente')}><${Icon} n="doc" s=${16} /> PDF para cliente</button>
        <button class="btn" onClick=${() => setPdf('interno')}><${Icon} n="eye" s=${16} /> Presupuesto interno</button>
        ${!order && !['rechazada'].includes(q.status) && html`<button class="btn" onClick=${() => UI.convertQuote(q.id)}><${Icon} n="cake" s=${16} /> Convertir en pedido</button>`}
        ${order && html`<button class="btn" onClick=${() => APP.tab('agenda', 'orderDetail', { id: order.id })}>Ver pedido ${order.folio}</button>`}
        ${q.status === 'borrador' ? html`<button class="btn ghost" onClick=${() => APP.go('quoteWizard', { id: q.id })}><${Icon} n="edit" s=${16} /> Editar</button>` : html`<button class="btn ghost" onClick=${revise}><${Icon} n="edit" s=${16} /> Crear revisión</button>`}
        <button class="btn ghost" onClick=${duplicate}><${Icon} n="copy" s=${16} /> Duplicar</button>
        <button class="btn ghost" onClick=${() => UI.copy(msg())}><${Icon} n="share" s=${16} /> Copiar mensaje</button>
      </div>
      ${!order && html`<${Card} title="Estado"><${Chips} small value=${q.status} set=${setStatus} options=${Object.entries(Mo.QUOTE_STATUS).filter(([k]) => k !== 'convertida').map(([k, v]) => [k, v.label])} /><//>`}
      <${Card} title="Productos">
        <table class="tbl"><thead><tr><th>Producto</th><th class="r">Cant.</th><th class="r">P. unitario</th><th class="r">Importe</th></tr></thead><tbody>
        ${q.items.map((it, i) => html`<tr><td>${it.name}${it.description && html`<small class="block-s muted">${it.description}</small>`}</td><td class="r num">${M.fmtNum(it.qty)}</td><td class="r num">${fm(it.unitPrice)}</td><td class="r num">${fm(t.lines[i])}</td></tr>`)}</tbody></table>
        <${KV} rows=${[['Subtotal', fm(t.subtotal)], t.discount && ['Descuento', '−' + fm(t.discount)], t.shipping && ['Envío', fm(t.shipping)], t.tax && ['IVA', fm(t.tax)], ['Total', fm(t.total), 'strong'], ['Anticipo', fm(t.deposit)], ['Entrega', UI.fd(q.deliveryAt, true)]]} />
      <//>
      <${Card} title="Rentabilidad (interno)" sub=${'Costos congelados el ' + UI.fd((q.snapshotAt || q.issueDate || '').slice(0, 10))}>
        <${KV} rows=${[['Insumos', fm(t.ingredients)], ['Otros variables', fm(t.variable)], ['Mano de obra', fm(t.labor)], ['Fijos asignados', fm(t.fixed)], ['Costo total', fm(t.totalCost), 'strong'], ['Ganancia', fm(t.profit), t.profit < 0 ? 'loss' : 'gain'], ['Margen', M.fmtPct(t.margin)]]} />
        <${Alerts} list=${F.dealAlerts(s, q, t).filter((a) => a.tone === 'error')} />
      <//>
      ${family.length > 1 && html`<${Card} title="Versiones"><ul class="list">${family.map((f) => html`<li><button class="li" onClick=${() => f.id !== q.id && APP.replace('quoteDetail', { id: f.id })}><div><b>Revisión ${f.revision}${f.id === q.id ? ' (esta)' : ''}</b><small class="muted">${UI.fd(f.issueDate)} · ${Mo.QUOTE_STATUS[f.status].label}</small></div><span class="num">${fm(F.dealTotals(f).total)}</span></button></li>`)}</ul><//>`}
      <${Card} title="Historial"><ul class="hist">${q.history.slice().reverse().map((h) => html`<li><small class="muted">${UI.fd(h.at)}</small> ${h.text}</li>`)}</ul><//>
      ${pdf && html`<${UI.PdfSheet} deal=${q} mode=${pdf} onClose=${() => setPdf(null)} />`}
    </div>`;
  };
  /* ---------- Vista previa y descarga de PDF ---------- */
  UI.PdfSheet = ({ deal, mode, onClose, sample }) => {
    const s = APP.s;
    const [cfg, setCfg] = useState({ template: s.pdf.template, size: s.pdf.size });
    const [state, setState] = useState({ busy: true, err: '' });
    const box = useRef(null); const bytes = useRef(null);
    useEffect(() => {
      let cancel = false;
      (async () => {
        setState({ busy: true, err: '' });
        try {
          if (!window.jspdf) throw new Error('No se cargó la librería de PDF (jsPDF).');
          const doc = DB.pdf.build(s, deal, mode, { ...cfg, appTokens: APP.tokens() });
          const buf = doc.output('arraybuffer'); bytes.current = buf;
          const lib = window['pdfjs-dist/build/pdf'];
          if (!lib) { setState({ busy: false, err: 'El PDF se generó, pero la vista previa no está disponible en este visor. Puedes descargarlo.' }); return; }
          const pdfDoc = await lib.getDocument({ data: buf.slice(0) }).promise;
          if (cancel || !box.current) return;
          box.current.innerHTML = '';
          for (let i = 1; i <= pdfDoc.numPages; i++) {
            const page = await pdfDoc.getPage(i); const vp = page.getViewport({ scale: 1.6 });
            const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.className = 'pdf-page'; c.setAttribute('aria-label', 'Página ' + i);
            box.current.appendChild(c);
            await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          }
          setState({ busy: false, err: '' });
        } catch (e) { console.error(e); setState({ busy: false, err: 'No se pudo generar la vista previa: ' + e.message }); }
      })();
      return () => { cancel = true; };
    }, [cfg.template, cfg.size]);
    const name = (mode === 'interno' ? 'Presupuesto-interno-' : 'Cotizacion-') + (deal.folio || 'muestra') + '.pdf';
    return html`<${Sheet} wide title=${mode === 'interno' ? 'Presupuesto interno · ' + (deal.folio || '') : 'Cotización para cliente · ' + (deal.folio || '')} onClose=${onClose}
      footer=${html`<button class="btn ghost" onClick=${onClose}>Cerrar</button><button class="btn primary" disabled=${!bytes.current} onClick=${() => UI.save(name, new Blob([bytes.current], { type: 'application/pdf' }))}><${Icon} n="down" s=${16} /> Descargar PDF</button>`}>
      ${mode === 'cliente' ? html`<p class="small tx-success">✓ Este documento no incluye costos internos, recetas ni márgenes.</p>` : html`<p class="small tx-warning">! Documento interno con costos y ganancias: no lo compartas con el cliente.</p>`}
      <div class="row gap wrap"><${Chips} small value=${cfg.template} set=${(v) => setCfg({ ...cfg, template: v })} options=${[['minimalista', 'Minimalista'], ['elegante', 'Elegante'], ['artesanal', 'Artesanal']]} /><${Chips} small value=${cfg.size} set=${(v) => setCfg({ ...cfg, size: v })} options=${[['letter', 'Carta'], ['a4', 'A4']]} /></div>
      ${state.busy && html`<p class="muted">Generando PDF…</p>`}${state.err && html`<p class="err">${state.err}</p>`}
      <div class="pdf-box" ref=${box}></div>
      <p class="muted small">Para imprimir o compartir por WhatsApp o correo, descarga el PDF y ábrelo desde tu dispositivo. El visor de prueba no permite imprimir directamente; la app móvil final usará el menú nativo de compartir.</p>
    <//>`;
  };
})();
