/* Dulce Balance · ui/manage.js — Gestión: insumos, inventario, compras, proveedores, clientes, costos fijos, mano de obra, equipos. */
(function () {
  const { html, useState, Icon, Card, Header, fm, Chips, Field, Text, Area, Money, Num, Sel, Search, Empty, Demo, Alerts, KV, clone, Toggle, Seg, Sheet } = UI;
  const { finance: F, models: Mo, ops: O, units: U, money: M } = DB;

  const MENU = [
    ['Operación', [['ingredients', 'Insumos', 'box', 'Ingredientes, materiales y precios'], ['inventory', 'Inventario', 'cart', 'Existencias, movimientos y compras'], ['suppliers', 'Proveedores', 'truck', 'Contactos y comparación de precios'], ['clients', 'Clientes', 'users', 'Fichas e historial']]],
    ['Costos', [['fixed', 'Costos fijos', 'coins', 'Renta, servicios y su reparto'], ['labor', 'Mano de obra', 'clock', 'Tarifas y calculadora'], ['equipment', 'Equipos', 'tool', 'Depreciación de hornos y utensilios']]],
    ['Análisis', [['finance', 'Finanzas', 'pay', 'Hoja resumen, pagos y gastos'], ['reports', 'Reportes', 'chart', 'Rentabilidad y tendencias'], ['calculators', 'Calculadoras', 'calc', 'Conversión, márgenes, moldes…']]],
    ['Ajustes', [['settings', 'Configuración', 'gear', 'Negocio, precios, capacidad, respaldo'], ['appearance', 'Apariencia', 'palette', 'Temas, colores y estilo']]]
  ];
  UI.views.manage = function Manage() {
    return html`<div><${Header} title="Gestión" sub="Administración general del negocio" />${UI.demoBanner()}
      ${MENU.map(([g, items]) => html`<h3 class="grp">${g}</h3><div class="menu">${items.map(([v, l, ic, d]) => html`<button class="menu-i" onClick=${() => APP.go(v)}><span class="qa-i"><${Icon} n=${ic} /></span><span><b>${l}</b><small class="muted">${d}</small></span><${Icon} n="chev" s=${18} /></button>`)}</div>`)}</div>`;
  };

  /* ---------- Formulario genérico ---------- */
  function FieldFor({ f, x, set }) {
    const [k, label, type, opt, hint] = f; const v = x[k]; const s = (val) => set({ ...x, [k]: val });
    const ctl = type === 'money' ? html`<${Money} value=${v} set=${s} />` : type === 'num' ? html`<${Num} value=${v} set=${s} suffix=${opt} />` : type === 'sel' ? html`<${Sel} value=${v} set=${s} options=${typeof opt === 'function' ? opt() : opt} />` : type === 'date' ? html`<input class="in" type="date" value=${v || ''} onInput=${(e) => s(e.target.value)} />` : type === 'area' ? html`<${Area} value=${v} set=${s} />` : type === 'toggle' ? html`<${Toggle} value=${v} set=${s} label=${opt || 'Activo'} />` : html`<${Text} value=${v} set=${s} type=${opt || 'text'} />`;
    return html`<${Field} label=${label} hint=${hint} wide=${type === 'area'}>${ctl}<//>`;
  }
  function Crud({ title, sub, coll, fields, make, row, extra, detail, onAdd, sortKey = 'name' }) {
    const s = APP.s; const [q, setQ] = useState(''); const [ed, setEd] = useState(null);
    const items = (s[coll] || []).filter((x) => JSON.stringify(x).toLowerCase().includes(q.toLowerCase())).sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey])));
    const save = () => { if (!String(ed.name || '').trim()) return UI.toast('Escribe un nombre', 'error'); APP.commit((st) => { const i = st[coll].findIndex((y) => y.id === ed.id); if (i >= 0) st[coll][i] = ed; else st[coll].push(ed); }, 'Guardado'); setEd(null); };
    const del = (x) => UI.confirm({ title: 'Eliminar «' + x.name + '»', text: 'Esta acción no se puede deshacer.', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => (st[coll] = st[coll].filter((y) => y.id !== x.id)), 'Eliminado'); setEd(null); } });
    return html`<div><${Header} title=${title} sub=${sub} back=${APP.back} actions=${html`<button class="btn primary sm" onClick=${() => (onAdd ? onAdd() : setEd(make()))}><${Icon} n="plus" s=${16} /> Agregar</button>`} />
      ${extra && extra()}
      <${Search} value=${q} set=${setQ} />
      ${items.length ? html`<ul class="list cardlist">${items.map((x) => html`<li><button class="li" onClick=${() => (detail ? detail(x) : setEd(clone(x)))}>${row(x)}</button></li>`)}</ul>` : html`<${Empty} text="Sin registros todavía." />`}
      ${ed && html`<${Sheet} title=${(s[coll].some((y) => y.id === ed.id) ? 'Editar' : 'Agregar') + ' · ' + title.toLowerCase()} onClose=${() => setEd(null)} footer=${html`${s[coll].some((y) => y.id === ed.id) && html`<button class="btn ghost danger-t" onClick=${() => del(ed)}>Eliminar</button>`}<button class="btn ghost" onClick=${() => setEd(null)}>Cancelar</button><button class="btn primary" onClick=${save}>Guardar</button>`}>
        <div class="grid2">${fields.map((f) => html`<${FieldFor} f=${f} x=${ed} set=${setEd} />`)}</div><//>`}
    </div>`;
  }
  UI.Crud = Crud;

  /* ---------- Insumos ---------- */
  UI.views.ingredients = function Ingredients() {
    const s = APP.s; const [q, setQ] = useState(''); const [cat, setCat] = useState('Todas');
    const list = s.ingredients.filter((i) => (cat === 'Todas' || i.category === cat) && (i.name + i.brand).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
    return html`<div><${Header} title="Insumos" sub=${s.ingredients.length + ' registrados'} back=${APP.back} actions=${html`<button class="btn primary sm" onClick=${() => APP.go('ingredientEdit', {})}><${Icon} n="plus" s=${16} /> Nuevo</button>`} />
      <${Search} value=${q} set=${setQ} ph="Buscar insumo o marca" /><${Chips} small value=${cat} set=${setCat} options=${['Todas', ...Mo.INGREDIENT_CATEGORIES]} />
      ${list.length ? html`<ul class="list cardlist">${list.map((i) => { const base = O.baseUnit(i); const uc = F.unitCost(i); return html`<li><button class="li" onClick=${() => APP.go('ingredientEdit', { id: i.id })}>
        ${i.photo ? html`<img class="thumb" src=${i.photo} alt="" />` : null}<div><b>${i.name}</b><small class="muted">${i.category}${i.brand ? ' · ' + i.brand : ''} · ${fm(i.price)} por ${M.fmtNum(i.qty)} ${i.unit}</small><span class="row gap-s">${!i.price && html`<${UI.Badge} tone="error" icon="!">Sin precio<//>`}${(i.stock || 0) < (i.minStock || 0) && html`<${UI.Badge} tone="warning" icon="▾">Stock bajo<//>`}<${Demo} x=${i} /></span></div>
        <div class="r"><b class="num">${fm(uc * (base === 'g' || base === 'ml' ? 1000 : 1), { decimals: 2 })}</b><small class="muted">por ${base === 'g' ? 'kg' : base === 'ml' ? 'litro' : base}</small></div></button></li>`; })}</ul>` : html`<${Empty} text="Registra tu primer insumo con su precio de compra." action=${html`<button class="btn primary" onClick=${() => APP.go('ingredientEdit', {})}>Nuevo insumo</button>`} />`}
    </div>`;
  };
  UI.views.ingredientEdit = function IngredientEdit({ p }) {
    const s = APP.s; const orig = p.id ? F.byId(s.ingredients, p.id) : null;
    const [x, setX] = useState(() => (orig ? clone(orig) : Mo.newIngredient()));
    const [err, setErr] = useState({});
    const up = (k, v) => setX({ ...x, [k]: v });
    const base = O.baseUnit(x);
    const used = s.recipes.filter((r) => r.items.some((it) => it.type === 'ing' && it.refId === x.id));
    const save = () => {
      const e = {}; if (!x.name.trim()) e.name = 'Escribe el nombre.'; if (!(x.qty > 0)) e.qty = 'La cantidad comprada debe ser mayor que cero.'; if (x.price < 0) e.price = 'Precio inválido.'; if (x.waste < 0 || x.waste >= 95) e.waste = 'La merma debe estar entre 0 y 94%.';
      setErr(e); if (Object.keys(e).length) return UI.toast('Revisa los campos marcados', 'error');
      const priceChanged = orig && (orig.price !== x.price || orig.qty !== x.qty || orig.unit !== x.unit);
      const y = clone(x);
      if (!orig || priceChanged) { y.priceUpdated = Mo.today(); y.priceHistory = [...(y.priceHistory || []), { date: Mo.today(), price: y.price, qty: y.qty, unit: y.unit }]; }
      APP.commit((st) => { const i = st.ingredients.findIndex((z) => z.id === y.id); if (i >= 0) st.ingredients[i] = y; else st.ingredients.push(y); }, priceChanged ? `Precio actualizado: ${used.length} receta(s) recalculadas. Las cotizaciones emitidas no cambian.` : 'Insumo guardado');
      APP.back();
    };
    const del = () => UI.confirm({ title: 'Eliminar insumo', text: used.length ? 'Se usa en: ' + used.map((r) => r.name).join(', ') + '. Esas recetas mostrarán un aviso.' : 'Esta acción no se puede deshacer.', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => (st.ingredients = st.ingredients.filter((z) => z.id !== x.id)), 'Insumo eliminado'); APP.back(); } });
    const conv = U.convert(1, base, x.unit, x);
    const uc = x.qty > 0 && conv.ok ? (x.price * conv.value) / x.qty : 0;
    return html`<div><${Header} title=${orig ? x.name || 'Insumo' : 'Nuevo insumo'} back=${APP.back} actions=${html`${orig && html`<button class="iconbtn" aria-label="Eliminar" onClick=${del}><${Icon} n="trash" /></button>`}<button class="btn primary sm" onClick=${save}>Guardar</button>`} />
      <${Card} title="Datos"><div class="grid2">
        <${Field} label="Nombre" error=${err.name}><${Text} value=${x.name} set=${(v) => up('name', v)} placeholder="Ej. Harina de trigo" /><//>
        <${Field} label="Categoría"><${Sel} value=${x.category} set=${(v) => up('category', v)} options=${Mo.INGREDIENT_CATEGORIES} /><//>
        <${Field} label="Marca"><${Text} value=${x.brand} set=${(v) => up('brand', v)} /><//>
        <${Field} label="Proveedor"><${Sel} value=${x.supplierId} set=${(v) => up('supplierId', v)} options=${[['', '—'], ...s.suppliers.map((y) => [y.id, y.name])]} /><//></div>
        <${UI.Photo} value=${x.photo} set=${(v) => up('photo', v)} /><//>
      <${Card} title="Compra y costo" sub="Ejemplo: 1 kg de harina por $40 → usar 250 g cuesta $10 antes de merma">
        <div class="grid3">
          <${Field} label="Precio de compra" error=${err.price}><${Money} value=${x.price} set=${(v) => up('price', v)} /><//>
          <${Field} label="Cantidad adquirida" error=${err.qty}><${Num} value=${x.qty} set=${(v) => up('qty', v)} /><//>
          <${Field} label="Unidad"><${Sel} value=${x.unit} set=${(v) => setX({ ...x, unit: v, stock: U.dimOf(v) === U.dimOf(x.unit) ? x.stock : 0 })} options=${U.list.map((u) => [u, U.UNITS[u].label])} /><//>
          <${Field} label="Merma" hint="Porcentaje que se desperdicia" error=${err.waste}><${Num} value=${x.waste} set=${(v) => up('waste', v)} suffix="%" /><//>
          ${U.dimOf(x.unit) !== 'masa' && html`<${Field} label=${U.dimOf(x.unit) === 'volumen' ? 'Densidad (g por ml)' : 'Gramos por pieza'} hint="Opcional: permite usarlo por peso"><${Num} value=${U.dimOf(x.unit) === 'volumen' ? x.density : x.gramsPerPiece} set=${(v) => up(U.dimOf(x.unit) === 'volumen' ? 'density' : 'gramsPerPiece', v)} /><//>`}
        </div>
        <div class="calc-box"><span>Costo unitario: <b class="num">${fm(uc, { decimals: 4 })}</b> por ${base}</span><span>Con merma: <b class="num">${fm(uc / (1 - Math.min(x.waste || 0, 94) / 100), { decimals: 4 })}</b> por ${base}</span>${orig && html`<span class="muted small">Precio actualizado: ${UI.fd(x.priceUpdated)}</span>`}</div>
        ${used.length ? html`<p class="muted small">Se usa en ${used.length} receta(s): ${used.map((r) => r.name).join(', ')}. Al cambiar el precio se recalculan sus costos actuales; las cotizaciones emitidas y pedidos confirmados conservan su costo histórico.</p>` : null}
      <//>
      <${Card} title="Inventario"><div class="grid3">
        <${Field} label=${'Existencias (' + base + ')'}><${Num} value=${x.stock} set=${(v) => up('stock', v)} suffix=${base} /><//>
        <${Field} label=${'Stock mínimo (' + base + ')'}><${Num} value=${x.minStock} set=${(v) => up('minStock', v)} suffix=${base} /><//>
        <${Field} label="Caducidad"><input class="in" type="date" value=${x.expiry} onInput=${(e) => up('expiry', e.target.value)} /><//></div>
        ${orig && x.stock !== orig.stock && html`<p class="muted small">El cambio de existencias se guardará como ajuste manual en el historial de inventario.</p>`}
        <${Field} label="Notas"><${Area} value=${x.notes} set=${(v) => up('notes', v)} /><//>
      <//>
      ${(x.priceHistory || []).length > 0 && html`<${Card} title="Historial de precios">${x.priceHistory.length > 1 && html`<${UI.Line} points=${x.priceHistory.map((h) => ({ label: h.date.slice(5), v: h.qty > 0 ? M.round((h.price * U.convert(1, base, h.unit, x).value) / h.qty * (base === 'pz' ? 1 : 1000)) : 0 }))} token="fIngredients" />`}
        <table class="tbl"><tbody>${x.priceHistory.slice().reverse().map((h) => html`<tr><td>${UI.fd(h.date)}</td><td class="r num">${fm(h.price)} / ${M.fmtNum(h.qty)} ${h.unit}</td></tr>`)}</tbody></table><//>`}
      <button class="btn primary wide" onClick=${() => { if (orig && x.stock !== orig.stock) { const diff = x.stock - orig.stock; APP.s.invMoves.push({ id: Mo.uid('mv'), date: Mo.today(), ingId: x.id, type: 'ajuste', qty: diff, cost: 0, note: 'Ajuste manual desde la ficha' }); } save(); }}>Guardar insumo</button>
    </div>`;
  };

  /* ---------- Inventario ---------- */
  UI.views.inventory = function Inventory() {
    const s = APP.s; const [tab, setTab] = useState('existencias'); const [mv, setMv] = useState(null); const [q, setQ] = useState('');
    const view = O.stockView(s).filter((v) => v.ing.name.toLowerCase().includes(q.toLowerCase()));
    const value = M.sum(O.stockView(s).map((v) => M.round(v.stock * F.unitCost(v.ing))));
    const saveMove = () => {
      const ing = F.byId(s.ingredients, mv.ingId); if (!ing) return UI.toast('Elige un insumo', 'error'); if (!(mv.qty > 0)) return UI.toast('La cantidad debe ser mayor que cero', 'error');
      if (mv.type !== 'entrada' && mv.type !== 'ajuste+' && mv.qty > (ing.stock || 0)) return UI.toast('No puedes sacar más de lo que hay en existencia (' + M.fmtNum(ing.stock) + ' ' + O.baseUnit(ing) + ')', 'error');
      APP.commit((st) => O.applyMove(st, { ingId: mv.ingId, type: mv.type === 'ajuste+' || mv.type === 'ajuste-' ? 'ajuste' : mv.type, qty: mv.type === 'entrada' || mv.type === 'ajuste+' ? mv.qty : -mv.qty, cost: mv.type === 'entrada' ? mv.cost : undefined, note: mv.note, date: mv.date }), 'Movimiento registrado');
      setMv(null);
    };
    return html`<div><${Header} title="Inventario" sub=${'Valor de existencias: ' + fm(value)} back=${APP.back} actions=${html`<button class="btn primary sm" onClick=${() => setMv({ ingId: s.ingredients[0] ? s.ingredients[0].id : '', type: 'entrada', qty: 0, cost: 0, note: '', date: Mo.today() })}><${Icon} n="plus" s=${16} /> Movimiento</button>`} />
      <${Seg} value=${tab} set=${setTab} options=${[['existencias', 'Existencias'], ['movimientos', 'Movimientos'], ['compras', 'Lista de compras']]} />
      ${tab === 'existencias' && html`<${Search} value=${q} set=${setQ} /><div class="chart-x"><table class="tbl"><thead><tr><th>Insumo</th><th class="r">Existencia</th><th class="r">Reservado</th><th class="r">Disponible</th><th class="r">Mínimo</th><th>Caducidad</th></tr></thead><tbody>
        ${view.map((v) => html`<tr><td><button class="link" onClick=${() => APP.go('ingredientEdit', { id: v.ing.id })}>${v.ing.name}</button></td><td class="r num">${M.fmtNum(v.stock, 0)} ${v.unit}</td><td class="r num">${M.fmtNum(v.reserved, 0)}</td><td class=${'r num ' + (v.low ? 'tx-loss' : '')}>${v.low ? '▾ ' : ''}${M.fmtNum(v.available, 0)}</td><td class="r num">${M.fmtNum(v.ing.minStock, 0)}</td><td class=${v.expired ? 'tx-loss' : v.expiring ? 'tx-warning' : ''}>${v.ing.expiry ? (v.expired ? '⌛ ' : '') + UI.fd(v.ing.expiry) : '—'}</td></tr>`)}</tbody></table></div>
        <p class="muted small">Reservado = cantidades apartadas para pedidos confirmados que aún no se producen. Al finalizar un pedido se descuenta el consumo real una sola vez.</p>`}
      ${tab === 'movimientos' && html`<ul class="list">${s.invMoves.slice().reverse().slice(0, 150).map((m) => { const ing = F.byId(s.ingredients, m.ingId); return html`<li class="li static"><div><b>${ing ? ing.name : 'Insumo eliminado'}</b><small class="muted">${UI.fd(m.date)} · ${{ entrada: 'Entrada (compra)', consumo: 'Consumo', merma: 'Merma', ajuste: 'Ajuste manual', salida: 'Salida' }[m.type] || m.type}${m.note ? ' · ' + m.note : ''}</small></div><span class=${'num ' + (m.qty < 0 ? 'tx-loss' : 'tx-gain')}>${m.qty > 0 ? '+' : ''}${M.fmtNum(m.qty, 0)} ${ing ? O.baseUnit(ing) : ''}${m.cost ? html`<small class="block-s muted">${fm(m.cost)}</small>` : ''}</span></li>`; })}</ul>`}
      ${tab === 'compras' && html`<${UI.Shopping} />`}
      ${mv && html`<${Sheet} title="Movimiento de inventario" onClose=${() => setMv(null)} footer=${html`<button class="btn ghost" onClick=${() => setMv(null)}>Cancelar</button><button class="btn primary" onClick=${saveMove}>Registrar</button>`}>
        <div class="grid2"><${Field} label="Insumo"><${Sel} value=${mv.ingId} set=${(v) => setMv({ ...mv, ingId: v })} options=${s.ingredients.map((i) => [i.id, i.name])} /><//>
        <${Field} label="Tipo"><${Sel} value=${mv.type} set=${(v) => setMv({ ...mv, type: v })} options=${[['entrada', 'Entrada por compra'], ['salida', 'Salida'], ['merma', 'Merma o desperdicio'], ['ajuste+', 'Ajuste (+)'], ['ajuste-', 'Ajuste (−)']]} /><//>
        <${Field} label=${'Cantidad (' + (F.byId(s.ingredients, mv.ingId) ? O.baseUnit(F.byId(s.ingredients, mv.ingId)) : '') + ')'}><${Num} value=${mv.qty} set=${(v) => setMv({ ...mv, qty: v })} /><//>
        ${mv.type === 'entrada' && html`<${Field} label="Costo pagado"><${Money} value=${mv.cost} set=${(v) => setMv({ ...mv, cost: v })} /><//>`}
        <${Field} label="Fecha"><input class="in" type="date" value=${mv.date} onInput=${(e) => setMv({ ...mv, date: e.target.value })} /><//>
        <${Field} label="Nota"><${Text} value=${mv.note} set=${(v) => setMv({ ...mv, note: v })} /><//></div>
        ${mv.type === 'merma' && html`<p class="muted small">Las mermas se reportan como pérdida real en los reportes del periodo.</p>`}<//>`}
    </div>`;
  };

  UI.Shopping = function Shopping() {
    const s = APP.s; const [h, setH] = useState(14); const [tent, setTent] = useState(false); const [mins, setMins] = useState(true);
    const l = O.shoppingList(s, h, { includeTentative: tent, restockMin: mins });
    const pending = l.rows.filter((r) => !r.checked);
    return html`<${Card} title="Lista de compras" sub=${'Presupuesto estimado: ' + fm(M.sum(pending.map((r) => r.cost)))}>
      <div class="row gap wrap"><${Field} label="Pedidos de los próximos"><${Sel} value=${String(h)} set=${(v) => setH(Number(v))} options=${[['3', '3 días'], ['7', '7 días'], ['14', '14 días'], ['30', '30 días']]} /><//><${Toggle} value=${tent} set=${setTent} label="Incluir pedidos tentativos" /><${Toggle} value=${mins} set=${setMins} label="Reponer a stock mínimo" /></div>
      ${l.rows.length ? html`<ul class="list">${l.rows.map((r) => html`<li class="li static"><label class="mini"><input type="checkbox" checked=${r.checked} disabled=${r.checked} onChange=${() => UI.confirm({ title: 'Marcar como comprado', text: `Se registra una entrada de ${r.packs} × ${M.fmtNum(r.ing.qty)} ${r.ing.unit} de ${r.ing.name} por ${fm(r.cost)}.`, yes: 'Registrar compra', onYes: () => APP.commit((st) => O.markBought(st, { ...r, ing: F.byId(st.ingredients, r.ing.id) }), 'Compra registrada en inventario') })} aria-label=${'Comprado: ' + r.ing.name} /></label>
        <div><b class=${r.checked ? 'done' : ''}>${r.ing.name}</b><small class="muted">Necesario ${M.fmtNum(r.need, 0)} ${r.unit} · hay ${M.fmtNum(r.stock, 0)} · faltan ${M.fmtNum(r.missing, 0)} ${r.unit}${r.orders.length ? ' · ' + r.orders.join(', ') : ''}</small></div>
        <div class="r"><b class="num">${fm(r.cost)}</b><small class="muted">${r.packs} × ${M.fmtNum(r.ing.qty)} ${r.ing.unit}</small></div></li>`)}</ul>` : html`<p class="muted">No hace falta comprar nada para este periodo.</p>`}
      ${l.rows.some((r) => r.checked) && html`<button class="btn sm ghost" onClick=${() => APP.commit((st) => (st.shopping.checked = {}), 'Lista reiniciada')}>Reiniciar marcas</button>`}
    <//>`;
  };

  /* ---------- Proveedores ---------- */
  UI.views.suppliers = function Suppliers() {
    const s = APP.s; const [ing, setIng] = useState(s.supplierPrices[0] ? s.supplierPrices[0].ingredientId : (s.ingredients[0] || {}).id); const [np, setNp] = useState(null);
    const rows = s.supplierPrices.filter((p) => p.ingredientId === ing).map((p) => { const i = F.byId(s.ingredients, p.ingredientId); const base = i ? O.baseUnit(i) : 'g'; const c = i ? U.convert(1, base, p.unit, i) : { ok: false }; return { p, sup: F.byId(s.suppliers, p.supplierId), per: c.ok && p.qty > 0 ? (p.price * c.value) / p.qty : 0, base }; }).sort((a, b) => a.per - b.per);
    const extra = () => html`<${Card} title="Comparar precios de un ingrediente">
      <div class="row gap wrap"><${Sel} value=${ing} set=${setIng} options=${s.ingredients.map((i) => [i.id, i.name])} aria-label="Ingrediente" /><button class="btn sm ghost" onClick=${() => setNp({ id: Mo.uid('sp'), supplierId: (s.suppliers[0] || {}).id, ingredientId: ing, price: 0, qty: 1, unit: (F.byId(s.ingredients, ing) || {}).unit || 'kg', date: Mo.today() })}>Agregar precio</button></div>
      ${rows.length ? html`<table class="tbl"><thead><tr><th>Proveedor</th><th class="r">Precio</th><th class="r">Por unidad base</th></tr></thead><tbody>${rows.map((r, i) => html`<tr class=${i === 0 ? 'strong' : ''}><td>${i === 0 ? '★ ' : ''}${r.sup ? r.sup.name : '—'}<small class="block-s muted">${UI.fd(r.p.date)}</small></td><td class="r num">${fm(r.p.price)} / ${M.fmtNum(r.p.qty)} ${r.p.unit}</td><td class="r num">${fm(r.per * (r.base === 'pz' ? 1 : 1000))} ${r.base === 'pz' ? '/pz' : r.base === 'g' ? '/kg' : '/l'}</td></tr>`)}</tbody></table>${rows.length > 1 && html`<p class="small tx-success">Ahorro eligiendo el más barato: ${fm((rows[rows.length - 1].per - rows[0].per) * (rows[0].base === 'pz' ? 1 : 1000))} por ${rows[0].base === 'pz' ? 'pieza' : rows[0].base === 'g' ? 'kg' : 'litro'}.</p>`}` : html`<p class="muted small">Sin precios de proveedores para este ingrediente.</p>`}
      ${np && html`<${Sheet} title="Precio de proveedor" onClose=${() => setNp(null)} footer=${html`<button class="btn ghost" onClick=${() => setNp(null)}>Cancelar</button><button class="btn primary" onClick=${() => { if (!np.supplierId || !(np.qty > 0)) return UI.toast('Completa proveedor y cantidad', 'error'); APP.commit((st) => st.supplierPrices.push(np), 'Precio agregado'); setNp(null); }}>Guardar</button>`}><div class="grid2"><${Field} label="Proveedor"><${Sel} value=${np.supplierId} set=${(v) => setNp({ ...np, supplierId: v })} options=${s.suppliers.map((x) => [x.id, x.name])} /><//><${Field} label="Precio"><${Money} value=${np.price} set=${(v) => setNp({ ...np, price: v })} /><//><${Field} label="Cantidad"><${Num} value=${np.qty} set=${(v) => setNp({ ...np, qty: v })} /><//><${Field} label="Unidad"><${Sel} value=${np.unit} set=${(v) => setNp({ ...np, unit: v })} options=${U.list} /><//></div><//>`}
    <//>`;
    return html`<${Crud} title="Proveedores" sub="Contactos, productos y tiempos de entrega" coll="suppliers" make=${Mo.newSupplier} extra=${extra}
      fields=${[['name', 'Nombre comercial'], ['contact', 'Contacto'], ['phone', 'Teléfono', 'text', 'tel'], ['email', 'Correo', 'text', 'email'], ['products', 'Productos disponibles'], ['leadDays', 'Tiempo de entrega', 'num', 'días'], ['notes', 'Observaciones', 'area']]}
      row=${(x) => { const buys = s.invMoves.filter((m) => m.type === 'entrada' && (F.byId(s.ingredients, m.ingId) || {}).supplierId === x.id); return html`<div><b>${x.name}</b><small class="muted">${x.products || '—'} · entrega en ${x.leadDays} día(s)${x.phone ? ' · ' + x.phone : ''}</small><small class="muted">Compras registradas: ${buys.length} (${fm(M.sum(buys.map((b) => b.cost)))})</small><${Demo} x=${x} /></div>`; }} />`;
  };

  /* ---------- Clientes ---------- */
  UI.views.clients = function Clients() {
    const s = APP.s;
    return html`<${Crud} title="Clientes" sub=${s.clients.length + ' registrados'} coll="clients" make=${Mo.newClient} onAdd=${() => APP.go('clientDetail', { id: 'new' })} detail=${(x) => APP.go('clientDetail', { id: x.id })}
      fields=${[]} row=${(c) => { const os = s.orders.filter((o) => o.clientId === c.id && o.status !== 'cancelado'); const bal = M.sum(os.map(F.orderBalance)); return html`<div><b>${c.name}</b><small class="muted">${c.phone || 'Sin teléfono'} · ${os.length} pedido(s) · comprado ${fm(M.sum(os.map((o) => F.dealTotals(o).total)))}</small><span class="row gap-s">${bal > 0 && html`<${UI.Badge} tone="warning" icon="$">Debe ${fm(bal)}<//>`}${c.allergies && html`<${UI.Badge} tone="error" icon="!">Alergias<//>`}<${Demo} x=${c} /></span></div>`; }} />`;
  };
  const CLIENT_FIELDS = [['name', 'Nombre'], ['phone', 'Teléfono', 'text', 'tel'], ['email', 'Correo', 'text', 'email'], ['address', 'Dirección'], ['birthday', 'Cumpleaños', 'date'], ['preferences', 'Preferencias'], ['allergies', 'Alergias declaradas'], ['notes', 'Notas', 'area']];
  UI.views.clientDetail = function ClientDetail({ p }) {
    const s = APP.s; const isNew = !F.byId(s.clients, p.id);
    const [c, setC] = useState(() => clone(F.byId(s.clients, p.id) || Mo.newClient()));
    const qs = s.quotes.filter((q) => q.clientId === c.id); const os = s.orders.filter((o) => o.clientId === c.id);
    const bought = M.sum(os.filter((o) => o.status !== 'cancelado').map((o) => F.dealTotals(o).total)); const bal = M.sum(os.filter((o) => o.status !== 'cancelado').map(F.orderBalance));
    const save = () => { if (!c.name.trim()) return UI.toast('Escribe el nombre', 'error'); APP.commit((st) => { const i = st.clients.findIndex((y) => y.id === c.id); if (i >= 0) { st.clients[i] = c; st.quotes.concat(st.orders).forEach((d) => { if (d.clientId === c.id && d.status !== 'convertida') { d.clientName = c.name; } }); } else st.clients.push(c); }, 'Cliente guardado'); };
    return html`<div><${Header} title=${c.name || 'Nuevo cliente'} back=${APP.back} actions=${html`<button class="btn primary sm" onClick=${save}>Guardar</button>`} />
      <div class="stats sm"><${UI.Stat} label="Importe total comprado" value=${fm(bought)} /><${UI.Stat} label="Saldo pendiente" value=${fm(bal)} tone=${bal > 0 ? 'warning' : ''} /><${UI.Stat} label="Cotizaciones" value=${qs.length} /><${UI.Stat} label="Pedidos" value=${os.length} /></div>
      <${Card} title="Ficha"><div class="grid2">${CLIENT_FIELDS.map((f) => html`<${FieldFor} f=${f} x=${c} set=${setC} />`)}</div><//>
      <${Card} title="Historial de cotizaciones">${qs.length ? html`<ul class="list">${qs.map((q) => html`<li><button class="li" onClick=${() => APP.tab('cotizaciones', 'quoteDetail', { id: q.id })}><div><b>${q.folio}</b><small class="muted">${UI.fd(q.issueDate)} · ${Mo.QUOTE_STATUS[q.status].label}</small></div><span class="num">${fm(F.dealTotals(q).total)}</span></button></li>`)}</ul>` : html`<p class="muted">Sin cotizaciones.</p>`}<//>
      <${Card} title="Historial de pedidos">${os.length ? html`<ul class="list">${os.map((o) => html`<li><button class="li" onClick=${() => APP.tab('agenda', 'orderDetail', { id: o.id })}><div><b>${o.folio}</b><small class="muted">${UI.fd(o.deliveryAt)} · ${Mo.ORDER_STATUS[o.status].label}</small></div><span class="num">${fm(F.dealTotals(o).total)}</span></button></li>`)}</ul>` : html`<p class="muted">Sin pedidos.</p>`}<//>
      ${!isNew && html`<button class="btn ghost danger-t" onClick=${() => UI.confirm({ title: 'Eliminar cliente', text: 'Sus cotizaciones y pedidos se conservan con el nombre registrado.', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => (st.clients = st.clients.filter((y) => y.id !== c.id)), 'Cliente eliminado'); APP.back(); } })}>Eliminar cliente</button>`}
    </div>`;
  };

  /* ---------- Costos fijos ---------- */
  UI.views.fixed = function Fixed() {
    const s = APP.s; const mf = F.monthlyFixed(s); const r = F.fixedRates(s); const a = s.settings.fixedAllocation;
    const setA = (k, v) => APP.commit((st) => (st.settings.fixedAllocation[k] = v));
    const dupCat = s.fixedCosts.some((f) => /deprecia/i.test(f.name + f.category)) && s.equipment.length;
    const extra = () => html`<${Card} title="Reparto de costos fijos" sub=${'Total mensual: ' + fm(mf.total) + ' (catálogo ' + fm(mf.fixedTotal) + ' + depreciación ' + fm(mf.depTotal) + ')'}>
      <${Field} label="Método de distribución"><${Chips} value=${a.method} set=${(v) => setA('method', v)} options=${[['pedidos', 'Por pedidos'], ['horas', 'Por horas productivas'], ['unidades', 'Por unidades'], ['manual', 'Manual']]} /><//>
      <div class="grid3">${a.method === 'pedidos' && html`<${Field} label="Pedidos esperados al mes"><${Num} value=${a.expectedOrders} set=${(v) => setA('expectedOrders', v)} /><//>`}${a.method === 'horas' && html`<${Field} label="Horas productivas al mes"><${Num} value=${a.productiveHours} set=${(v) => setA('productiveHours', v)} suffix="h" /><//>`}${a.method === 'unidades' && html`<${Field} label="Unidades producidas al mes"><${Num} value=${a.expectedUnits} set=${(v) => setA('expectedUnits', v)} /><//>`}${a.method === 'manual' && html`<${Field} label="Monto por pedido"><${Money} value=${a.manualPerOrder} set=${(v) => setA('manualPerOrder', v)} /><//>`}</div>
      <div class="calc-box"><b>${a.method === 'pedidos' ? fm(r.perOrder) + ' por pedido' : a.method === 'horas' ? fm(r.perHour) + ' por hora de trabajo' : a.method === 'unidades' ? fm(r.perUnit) + ' por unidad' : fm(r.manual) + ' por pedido'}</b><small class="muted">Ejemplo: $3,000 al mes entre 60 pedidos = $50 por pedido.</small></div>
      ${r.invalid && html`<p class="err">El divisor es cero: captura un valor mayor que cero.</p>`}
      ${dupCat ? html`<${Alerts} list=${[{ tone: 'warning', text: 'Tienes un costo fijo con «depreciación» y también equipos registrados: la depreciación de equipos ya se suma automáticamente. Evita contarla dos veces.' }]} />` : null}
      <p class="muted small">La depreciación de los equipos activos se incluye automáticamente. En los reportes consolidados puedes usar los fijos reales del periodo en lugar de los asignados, nunca ambos.</p>
    <//>`;
    return html`<${Crud} title="Costos fijos" sub=${fm(mf.total) + ' al mes'} coll="fixedCosts" make=${Mo.newFixed} extra=${extra}
      fields=${[['name', 'Concepto'], ['category', 'Categoría', 'sel', Mo.FIXED_CATEGORIES], ['amount', 'Importe', 'money'], ['period', 'Periodicidad', 'sel', Object.entries(Mo.PERIODS)], ['active', 'Estado', 'toggle', 'Activo (se incluye en el reparto)']]}
      row=${(x) => html`<div><b>${x.name}</b><small class="muted">${x.category} · ${Mo.PERIODS[x.period]}${x.active === false ? ' · inactivo' : ''}</small><${Demo} x=${x} /></div><div class="r"><b class="num">${fm(x.amount)}</b><small class="muted num">${fm(M.round(x.amount * F.PERIOD_TO_MONTH[x.period]))}/mes</small></div>`} />`;
  };

  /* ---------- Mano de obra ---------- */
  UI.views.labor = function Labor() {
    const s = APP.s; const [c, setC] = useState({ income: 1500000, hours: 120, fixedToo: false });
    const mf = F.monthlyFixed(s).total; const sug = F.suggestHourlyRate(c.income + (c.fixedToo ? mf : 0), c.hours);
    const extra = () => html`<${Card} title="Calculadora de tarifa por hora" sub="Costo de mano de obra = horas de trabajo activo × tarifa">
      <div class="grid2"><${Field} label="Ingreso mensual deseado (tu sueldo)"><${Money} value=${c.income} set=${(v) => setC({ ...c, income: v })} /><//><${Field} label="Horas productivas disponibles al mes" hint="Solo horas de trabajo activo, sin esperas"><${Num} value=${c.hours} set=${(v) => setC({ ...c, hours: v })} suffix="h" /><//></div>
      <${Toggle} value=${c.fixedToo} set=${(v) => setC({ ...c, fixedToo: v })} label="Incluir también los costos fijos (si no los repartes aparte)" />
      <div class="calc-box"><span>Tarifa sugerida: <b class="num big">${fm(sug)}</b> por hora</span>${c.fixedToo && html`<small class="tx-warning">Si incluyes los fijos aquí, desactiva su reparto para no contarlos dos veces.</small>`}
      <button class="btn sm" onClick=${() => APP.commit((st) => (F.byId(st.laborRates, st.settings.laborRateId).rate = sug), 'Tarifa general actualizada')}>Aplicar a la tarifa general</button></div>
      <${Field} label="Tarifa predeterminada"><${Sel} value=${s.settings.laborRateId} set=${(v) => APP.commit((st) => (st.settings.laborRateId = v))} options=${s.laborRates.map((r) => [r.id, r.name])} /><//>
      <p class="muted small">Registra tarifas distintas por complejidad (p. ej. decoración especializada) y asígnalas a cada actividad de la receta.</p><//>`;
    return html`<${Crud} title="Mano de obra" sub="Tarifas por hora" coll="laborRates" make=${() => ({ id: Mo.uid('lr'), name: '', rate: 6000 })} extra=${extra} fields=${[['name', 'Nombre de la tarifa'], ['rate', 'Tarifa por hora', 'money']]} row=${(x) => html`<div><b>${x.name}</b>${x.id === s.settings.laborRateId && html`<small class="muted">Predeterminada</small>`}</div><b class="num">${fm(x.rate)}/h</b>`} />`;
  };

  /* ---------- Equipos ---------- */
  UI.views.equipment = function Equipment() {
    const s = APP.s;
    return html`<${Crud} title="Equipos" sub=${'Depreciación mensual: ' + fm(F.monthlyFixed(s).depTotal)} coll="equipment" make=${Mo.newEquipment}
      extra=${() => html`<p class="muted small">Depreciación lineal = (precio de adquisición − valor residual) ÷ vida útil. Se suma a los costos fijos mensuales.</p>`}
      fields=${[['name', 'Equipo'], ['cost', 'Precio de adquisición', 'money'], ['residual', 'Valor residual', 'money'], ['lifeYears', 'Vida útil', 'num', 'años'], ['purchaseDate', 'Fecha de compra', 'date'], ['watts', 'Potencia (para calcular luz)', 'num', 'W'], ['active', 'Estado', 'toggle', 'Incluir en costos fijos']]}
      row=${(x) => { const d = F.depreciation(x.cost, x.residual, x.lifeYears); return html`<div><b>${x.name}</b><small class="muted">${fm(x.cost)} · ${x.lifeYears} años · residual ${fm(x.residual)}${x.active === false ? ' · excluido' : ''}</small><${Demo} x=${x} /></div><div class="r"><b class="num">${fm(d.monthly)}/mes</b><small class="muted num">${fm(d.annual)}/año</small></div>`; }} />`;
  };
})();
