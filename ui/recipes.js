/* Dulce Balance · ui/recipes.js — Biblioteca de recetas, detalle con escalado y simulador, editor. */
(function () {
  const { html, useState, Icon, Card, Header, fm, Chips, Field, Text, Area, Money, Num, Sel, Search, Empty, Demo, Alerts, KV, clone, Toggle } = UI;
  const { finance: F, models: Mo, units: U, money: M } = DB;

  UI.views.recipes = function Recipes() {
    const s = APP.s;
    const [q, setQ] = useState(''); const [cat, setCat] = useState('Todas'); const [sort, setSort] = useState('nombre');
    let list = s.recipes.filter((r) => (cat === 'Todas' || r.category === cat) && r.name.toLowerCase().includes(q.toLowerCase())).map((r) => ({ r, sm: F.recipeSummary(s, r) }));
    list.sort((a, b) => (sort === 'margen' ? b.sm.margin - a.sm.margin : sort === 'costo' ? b.sm.total - a.sm.total : a.r.name.localeCompare(b.r.name)));
    const cats = ['Todas', ...new Set(s.recipes.map((r) => r.category))];
    return html`<div>
      <${Header} title="Recetas" sub=${s.recipes.length + ' recetas y subrecetas'} actions=${html`<button class="btn primary sm" onClick=${() => APP.go('recipeEdit', {})}><${Icon} n="plus" s=${16} /> Nueva</button>`} />
      <${Search} value=${q} set=${setQ} ph="Buscar receta" />
      <div class="row between wrap gap"><${Chips} small value=${cat} set=${setCat} options=${cats} /><${Sel} value=${sort} set=${setSort} aria-label="Ordenar" options=${[['nombre', 'Ordenar: nombre'], ['margen', 'Ordenar: margen'], ['costo', 'Ordenar: costo']]} /></div>
      ${list.length ? html`<div class="cards">${list.map(({ r, sm }) => html`<button class="rcard" onClick=${() => APP.go('recipeDetail', { id: r.id })}>
        ${r.photo ? html`<img src=${r.photo} alt="" />` : html`<span class="rc-ph" aria-hidden="true"><${Icon} n="cake" s=${26} /></span>`}
        <div class="rc-b"><div class="row between"><b>${r.name}</b><${Demo} x=${r} /></div><small class="muted">${r.category} · rinde ${M.fmtNum(r.yieldQty)} ${r.yieldUnit}</small>
        <div class="rc-n"><span><small>Costo</small><b class="num">${fm(sm.total)}</b></span><span><small>Precio</small><b class="num">${sm.price ? fm(sm.price) : '—'}</b></span><span><small>Margen</small><b class=${'num ' + (sm.price && sm.margin < s.settings.minMarginAlert ? 'tx-loss' : '')}>${sm.price ? M.fmtPct(sm.margin) : '—'}</b></span></div>
        ${sm.alerts.length ? html`<small class="tx-warning">! ${sm.alerts.length} aviso(s)</small>` : null}</div></button>`)}</div>`
        : html`<${Empty} icon="book" text="Aún no hay recetas. Crea la primera con tus ingredientes." action=${html`<button class="btn primary" onClick=${() => APP.go('recipeEdit', {})}>Crear receta</button>`} />`}
    </div>`;
  };

  UI.views.recipeDetail = function RecipeDetail({ p }) {
    const s = APP.s; const r = F.byId(s.recipes, p.id);
    const [target, setTarget] = useState(r ? r.yieldQty : 1);
    const [sim, setSim] = useState(null);
    if (!r) return html`<${Header} title="Receta no encontrada" back=${APP.back} />`;
    const sm = F.recipeSummary(s, r);
    const scale = r.yieldQty > 0 ? (Number(target) || 0) / r.yieldQty : 0;
    const scaled = F.recipeCost(s, r, scale);
    const usedIn = s.recipes.filter((x) => (x.items || []).some((it) => it.type === 'rec' && it.refId === r.id));
    const del = () => UI.confirm({ title: 'Eliminar receta', text: usedIn.length ? `Se usa como subreceta en: ${usedIn.map((x) => x.name).join(', ')}. Esas recetas perderán este componente.` : 'Las cotizaciones y pedidos emitidos conservan sus costos históricos.', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((st) => (st.recipes = st.recipes.filter((x) => x.id !== r.id)), 'Receta eliminada'); APP.back(); } });
    const dup = () => { const c = clone(r); c.id = Mo.uid('rec'); c.name = r.name + ' (copia)'; delete c.demo; APP.commit((st) => st.recipes.push(c), 'Receta duplicada'); APP.replace('recipeDetail', { id: c.id }); };
    return html`<div>
      <${Header} title=${r.name} sub=${r.category + ' · rinde ' + M.fmtNum(r.yieldQty) + ' ' + r.yieldUnit} back=${APP.back} actions=${html`<button class="iconbtn" aria-label="Duplicar" onClick=${dup}><${Icon} n="copy" /></button><button class="iconbtn" aria-label="Editar" onClick=${() => APP.go('recipeEdit', { id: r.id })}><${Icon} n="edit" /></button><button class="iconbtn" aria-label="Eliminar" onClick=${del}><${Icon} n="trash" /></button>`} />
      ${r.photo && html`<img class="hero-img" src=${r.photo} alt=${r.name} />`}
      <${Demo} x=${r} />
      <${Alerts} list=${sm.alerts.map((a) => ({ tone: /circular|inferior/.test(a) ? 'error' : 'warning', text: a }))} />
      <${Card} title="Resumen de costos" sub="Un lote, tratado como un pedido">
        <${KV} rows=${[['Costo de ingredientes (con merma)', fm(sm.ingredients)], ['Otros costos variables', fm(sm.variable)], ['Mano de obra (' + M.fmtNum(sm.laborMinutes / 60, 2) + ' h activas)', fm(sm.labor)], ['Costos fijos asignados', fm(sm.fixed)], ['Costo total', fm(sm.total), 'strong'], ['Costo por ' + (r.yieldUnit.endsWith('s') ? r.yieldUnit.slice(0, -1) : r.yieldUnit), fm(sm.perPortion)], ['Precio sugerido (' + (r.targetMargin ?? s.settings.defaultMargin) + '% ' + (s.settings.pricingMode === 'recargo' && r.targetMargin == null ? 'recargo' : 'margen') + ')', sm.suggestError || fm(sm.suggested)], ['Precio de venta actual', sm.price ? fm(sm.price) : 'Sin definir'], ['Ganancia esperada', sm.price ? fm(sm.profit) : '—', sm.profit < 0 ? 'loss' : ''], ['Margen de utilidad', sm.price ? M.fmtPct(sm.margin) : '—']]} />
        <button class="btn sm ghost" onClick=${() => APP.commit((st) => (F.byId(st.recipes, r.id).salePrice = sm.suggested), 'Precio actualizado al sugerido')}>Usar precio sugerido como precio de venta</button>
      <//>
      <${Card} title="Ingredientes y componentes">
        <table class="tbl"><thead><tr><th>Componente</th><th class="r">Cantidad</th><th class="r">Costo</th></tr></thead><tbody>
          ${sm.lines.map((l) => html`<tr class=${l.error ? 'tx-loss' : ''}><td>${l.name}${l.error && html`<small class="block-s">${l.error}</small>`}</td><td class="r num">${M.fmtNum(l.qty)} ${l.unit}</td><td class="r num">${fm(l.costWithWaste)}</td></tr>`)}
          ${sm.subs.map((x) => html`<tr><td><span class="badge tone-info">Subreceta</span> ${x.name}<small class="block-s muted">Insumos ${fm(x.ingredients)} · var. ${fm(x.variable)} · M.O. ${fm(x.labor)}</small></td><td class="r num">${M.fmtNum(x.qty)} ${x.unit}</td><td class="r num">${fm(x.total)}</td></tr>`)}
        </tbody></table>
        ${usedIn.length ? html`<p class="muted small">Se usa como subreceta en: ${usedIn.map((x) => x.name).join(', ')}</p>` : null}
      <//>
      <${Card} title="Escalado automático" sub="Recalcula cantidades para otro tamaño de pedido">
        <div class="row gap wrap"><${Field} label=${'Cantidad requerida (' + r.yieldUnit + ')'}><${Num} value=${target} set=${setTarget} /><//><div class="scale-k"><small class="muted">Factor</small><b class="num">×${M.fmtNum(scale, 3)}</b></div></div>
        <table class="tbl"><thead><tr><th>Componente</th><th class="r">Original</th><th class="r">Escalado</th></tr></thead><tbody>
          ${(r.items || []).map((it) => { const ref = it.type === 'rec' ? F.byId(s.recipes, it.refId) : F.byId(s.ingredients, it.refId); return html`<tr><td>${ref ? ref.name : '¿?'}${it.fixed ? html` <small class="muted">(no escala)</small>` : ''}</td><td class="r num">${M.fmtNum(it.qty)} ${it.unit}</td><td class="r num"><b>${M.fmtNum(it.fixed ? it.qty : it.qty * scale)} ${it.unit}</b></td></tr>`; })}
        </tbody></table>
        <${KV} rows=${[['Costo directo escalado', fm(scaled.ingredients + scaled.variable + scaled.labor)], ['Horas de trabajo', M.fmtNum(scaled.laborMinutes / 60, 2) + ' h']]} />
        <p class="muted small">Los renglones marcados «no escala» (p. ej. caja o base) se mantienen; ajusta tiempos y costos no proporcionales en el editor o en cada cotización.</p>
      <//>
      <${Simulator} r=${r} sm=${sm} sim=${sim} setSim=${setSim} />
      <${Card} title="Producción">
        <${KV} rows=${[['Preparación', r.times.prep + ' min'], ['Horneado', r.times.bake + ' min'], ['Decoración', r.times.decor + ' min'], ['Reposo', r.times.rest + ' min'], ['Refrigeración', (r.times.chill || 0) + ' min'], ['Trabajo activo (mano de obra)', sm.laborMinutes + ' min'], ['Temperatura', r.temp || '—'], ['Tamaño', r.size || '—'], ['Vida útil', r.shelfLife || '—'], ['Conservación', r.storage || '—'], ['Dificultad', r.difficulty], ['Alérgenos', (r.allergens || []).join(', ') || 'Ninguno declarado']]} />
        ${r.steps && r.steps.length ? html`<h4>Procedimiento</h4><ol class="steps">${r.steps.map((x) => html`<li>${x}</li>`)}</ol>` : null}
        ${r.description && html`<p>${r.description}</p>`}${r.notes && html`<p class="muted">${r.notes}</p>`}
      <//>
      <button class="btn primary wide" onClick=${() => APP.tab('cotizaciones', 'quoteWizard', { recipeId: r.id })}>Cotizar esta receta</button>
    </div>`;
  };

  function Simulator({ r, sm, sim, setSim }) {
    const s = APP.s;
    const v = sim || { ingPct: 0, minutes: sm.laborMinutes, rate: F.rateOf(s), margin: r.targetMargin ?? s.settings.defaultMargin, commission: s.settings.payCommissionPct, fixed: sm.fixed };
    const set = (k, x) => setSim({ ...v, [k]: Number(x) || 0 });
    const ing = M.round(sm.ingredients * (1 + v.ingPct / 100));
    const labor = F.laborCost(v.minutes, v.rate);
    const cost = ing + sm.variable + labor + v.fixed;
    const pr = F.priceFromMargin(cost, v.margin, v.commission);
    const an = pr.ok ? F.analyzePrice(pr.value, cost, v.commission) : null;
    const mk = pr.ok ? F.priceFromMarkup(cost, v.margin, v.commission).value : 0;
    const row = (k, label, min, max, step, fmtv) => html`<div class="sim-r"><label for=${'sim-' + k}>${label}<b class="num">${fmtv(v[k])}</b></label><input id=${'sim-' + k} type="range" min=${min} max=${max} step=${step} value=${v[k]} onInput=${(e) => set(k, e.target.value)} /></div>`;
    return html`<${Card} title="Simulador de precio" sub="Mueve los controles: el precio cambia al instante. No modifica la receta.">
      ${row('ingPct', 'Variación del costo de insumos', -50, 100, 1, (x) => (x > 0 ? '+' : '') + x + '%')}
      ${row('minutes', 'Minutos de trabajo activo', 0, Math.max(600, sm.laborMinutes * 3), 5, (x) => x + ' min')}
      ${row('rate', 'Tarifa por hora', 0, 50000, 500, (x) => fm(x))}
      ${row('fixed', 'Costos fijos asignados', 0, Math.max(30000, sm.fixed * 3), 100, (x) => fm(x))}
      ${row('margin', 'Margen objetivo', 0, 80, 1, (x) => x + '%')}
      ${row('commission', 'Comisión de cobro', 0, 10, 0.5, (x) => x + '%')}
      <div class="sim-out"><div><small>Costo total</small><b class="num">${fm(cost)}</b></div><div><small>Precio con margen</small><b class="num tx-fIncome">${pr.ok ? fm(pr.value) : '—'}</b></div><div><small>Ganancia</small><b class="num tx-fProfit">${an ? fm(an.profit) : '—'}</b></div></div>
      ${!pr.ok && html`<p class="err">${pr.error}</p>`}
      <p class="muted small">Comparación: un <b>recargo</b> de ${v.margin}% sobre el costo daría ${fm(mk)}, con margen real de ${M.fmtPct(F.markupToMargin(v.margin))}.</p>
      ${sim && html`<button class="btn sm ghost" onClick=${() => setSim(null)}>Restablecer</button>`}
    <//>`;
  }

  UI.views.recipeEdit = function RecipeEdit({ p }) {
    const s = APP.s;
    const orig = p.id ? F.byId(s.recipes, p.id) : null;
    const [r, setR] = useState(() => (orig ? clone(orig) : Mo.newRecipe()));
    const [err, setErr] = useState({});
    const up = (k, v) => setR({ ...r, [k]: v });
    const upIt = (i, k, v) => { const items = clone(r.items); items[i][k] = v; setR({ ...r, items }); };
    const preview = F.recipeSummary({ ...s, recipes: s.recipes.filter((x) => x.id !== r.id).concat([r]) }, r);
    const addIng = (id) => { const ing = F.byId(s.ingredients, id); if (!ing) return; setR({ ...r, items: [...r.items, { id: Mo.uid('ri'), type: 'ing', refId: id, qty: 0, unit: U.BASE[U.dimOf(ing.unit)] }] }); };
    const addRec = (id) => { if (F.wouldCycle({ ...s, recipes: s.recipes.filter((x) => x.id !== r.id).concat([r]) }, r.id, id)) return UI.toast('No se puede: crearía una referencia circular entre recetas', 'error'); const sub = F.byId(s.recipes, id); setR({ ...r, items: [...r.items, { id: Mo.uid('ri'), type: 'rec', refId: id, qty: sub.yieldQty, unit: sub.yieldUnit }] }); };
    const save = () => {
      const e = {};
      if (!r.name.trim()) e.name = 'Escribe el nombre de la receta.';
      if (!(r.yieldQty > 0)) e.yield = 'El rendimiento debe ser mayor que cero.';
      if (r.items.some((it) => !(Number(it.qty) >= 0))) e.items = 'Hay cantidades inválidas.';
      if (r.targetMargin !== null && r.targetMargin !== '' && (r.targetMargin >= 100 || r.targetMargin < 0)) e.margin = 'El margen debe estar entre 0 y 99%.';
      setErr(e); if (Object.keys(e).length) return UI.toast('Revisa los campos marcados', 'error');
      APP.commit((st) => { const i = st.recipes.findIndex((x) => x.id === r.id); if (i >= 0) st.recipes[i] = r; else st.recipes.push(r); }, orig ? 'Receta actualizada' : 'Receta creada');
      APP.replace('recipeDetail', { id: r.id });
    };
    const ingOpts = [['', '+ Agregar ingrediente…'], ...s.ingredients.map((i) => [i.id, i.name + (i.price ? '' : ' (sin precio)')])];
    const recOpts = [['', '+ Agregar subreceta…'], ...s.recipes.filter((x) => x.id !== r.id).map((x) => [x.id, x.name])];
    return html`<div>
      <${Header} title=${orig ? 'Editar receta' : 'Nueva receta'} back=${APP.back} actions=${html`<button class="btn primary sm" onClick=${save}>Guardar</button>`} />
      <${Card} title="Datos generales">
        <div class="grid2">
          <${Field} label="Nombre" error=${err.name} wide><${Text} value=${r.name} set=${(v) => up('name', v)} placeholder="Ej. Pastel tres leches" /><//>
          <${Field} label="Categoría"><${Sel} value=${r.category} set=${(v) => up('category', v)} options=${Mo.RECIPE_CATEGORIES} /><//>
          <${Field} label="Dificultad"><${Sel} value=${r.difficulty} set=${(v) => up('difficulty', v)} options=${['Baja', 'Media', 'Alta']} /><//>
          <${Field} label="Rinde" error=${err.yield}><${Num} value=${r.yieldQty} set=${(v) => up('yieldQty', v)} /><//>
          <${Field} label="Unidad de rendimiento" hint="porciones, piezas, g, molde…"><${Text} value=${r.yieldUnit} set=${(v) => up('yieldUnit', v)} list="yu" /><datalist id="yu"><option value="porciones" /><option value="piezas" /><option value="g" /><option value="molde 24 cm" /></datalist><//>
          <${Field} label="Descripción" wide><${Area} value=${r.description} set=${(v) => up('description', v)} /><//>
        </div>
        <${UI.Photo} value=${r.photo} set=${(v) => up('photo', v)} />
      <//>
      <${Card} title="Ingredientes y subrecetas" sub="Las unidades se convierten automáticamente cuando son compatibles">
        ${err.items && html`<p class="err">${err.items}</p>`}
        ${r.items.map((it, i) => { const ref = it.type === 'rec' ? F.byId(s.recipes, it.refId) : F.byId(s.ingredients, it.refId); const units = it.type === 'rec' ? [ref ? ref.yieldUnit : it.unit] : ref ? U.compatibleUnits(ref.unit, ref) : U.list; const line = it.type === 'ing' && ref ? F.ingredientLine(ref, it.qty, it.unit) : null;
          return html`<div class="item-row"><div class="grow"><b>${it.type === 'rec' ? '↳ ' : ''}${ref ? ref.name : 'Elemento eliminado'}</b>${line && !line.ok && html`<small class="err">${line.error}</small>`}${line && line.ok && html`<small class="muted num">${fm(line.cost)} · con merma ${fm(line.costWithWaste)}</small>`}</div>
            <${Num} value=${it.qty} set=${(v) => upIt(i, 'qty', v)} aria-label="Cantidad" />
            <${Sel} value=${it.unit} set=${(v) => upIt(i, 'unit', v)} options=${units} aria-label="Unidad" />
            <label class="mini"><input type="checkbox" checked=${!!it.fixed} onChange=${(e) => upIt(i, 'fixed', e.target.checked)} /> no escala</label>
            <button class="iconbtn" aria-label="Quitar" onClick=${() => setR({ ...r, items: r.items.filter((_, j) => j !== i) })}><${Icon} n="x" /></button></div>`; })}
        <div class="grid2"><${Sel} value="" set=${addIng} options=${ingOpts} aria-label="Agregar ingrediente" /><${Sel} value="" set=${addRec} options=${recOpts} aria-label="Agregar subreceta" /></div>
        ${!s.ingredients.length && html`<p class="muted small">No tienes insumos. <button class="link" onClick=${() => APP.go('ingredientEdit', {})}>Registrar insumo</button></p>`}
      <//>
      <${Card} title="Mano de obra" sub="Solo tiempo activo. El horneado sin supervisión y el reposo no se cobran como trabajo.">
        ${r.labor.map((l, i) => html`<div class="item-row"><${Sel} value=${l.activity} set=${(v) => { const x = clone(r.labor); x[i].activity = v; up('labor', x); }} options=${Mo.LABOR_ACTIVITIES} aria-label="Actividad" />
          <${Num} value=${l.minutes} set=${(v) => { const x = clone(r.labor); x[i].minutes = v; up('labor', x); }} suffix="min" aria-label="Minutos" />
          <${Sel} value=${l.rateId} set=${(v) => { const x = clone(r.labor); x[i].rateId = v; up('labor', x); }} options=${s.laborRates.map((x) => [x.id, x.name + ' ' + fm(x.rate) + '/h'])} aria-label="Tarifa" />
          <label class="mini"><input type="checkbox" checked=${!!l.fixed} onChange=${(e) => { const x = clone(r.labor); x[i].fixed = e.target.checked; up('labor', x); }} /> no escala</label>
          <button class="iconbtn" aria-label="Quitar" onClick=${() => up('labor', r.labor.filter((_, j) => j !== i))}><${Icon} n="x" /></button></div>`)}
        <button class="btn ghost sm" onClick=${() => up('labor', [...r.labor, { id: Mo.uid('lb'), activity: 'Preparación', minutes: 30, rateId: s.settings.laborRateId }])}><${Icon} n="plus" s=${16} /> Agregar actividad</button>
      <//>
      <${Card} title="Otros costos variables" sub="Empaques, cajas, gas o luz directos, entregas…">
        ${r.variable.map((v, i) => html`<div class="item-row"><${Text} value=${v.name} set=${(x) => { const a = clone(r.variable); a[i].name = x; up('variable', a); }} aria-label="Concepto" placeholder="Concepto" />
          <${Money} value=${v.amount} set=${(x) => { const a = clone(r.variable); a[i].amount = x; up('variable', a); }} aria-label="Importe" />
          <${Sel} value=${v.basis} set=${(x) => { const a = clone(r.variable); a[i].basis = x; up('variable', a); }} options=${Object.entries(Mo.VARIABLE_BASIS)} aria-label="Base" />
          <button class="iconbtn" aria-label="Quitar" onClick=${() => up('variable', r.variable.filter((_, j) => j !== i))}><${Icon} n="x" /></button></div>`)}
        <button class="btn ghost sm" onClick=${() => up('variable', [...r.variable, { id: Mo.uid('v'), name: '', kind: 'Empaques', amount: 0, basis: 'lote' }])}><${Icon} n="plus" s=${16} /> Agregar costo</button>
        <p class="muted small">Para estimar luz o gas usa Gestión › Calculadoras. «Por pedido» se cobra una sola vez aunque escales la receta.</p>
      <//>
      <${Card} title="Tiempos y conservación">
        <div class="grid3">${[['prep', 'Preparación'], ['bake', 'Horneado'], ['decor', 'Decoración'], ['rest', 'Reposo'], ['chill', 'Refrigeración']].map(([k, l]) => html`<${Field} label=${l}><${Num} value=${r.times[k]} set=${(v) => up('times', { ...r.times, [k]: v })} suffix="min" /><//>`)}
          <${Field} label="Temperatura"><${Text} value=${r.temp} set=${(v) => up('temp', v)} placeholder="175 °C" /><//><${Field} label="Tamaño y dimensiones"><${Text} value=${r.size} set=${(v) => up('size', v)} /><//><${Field} label="Vida útil"><${Text} value=${r.shelfLife} set=${(v) => up('shelfLife', v)} /><//><${Field} label="Conservación"><${Text} value=${r.storage} set=${(v) => up('storage', v)} /><//></div>
        <${Field} label="Alérgenos"><${Chips} multi small value=${r.allergens} set=${(v) => up('allergens', v)} options=${Mo.ALLERGENS} /><//>
        <${Field} label="Procedimiento (un paso por línea)"><${Area} value=${(r.steps || []).join('\n')} set=${(v) => up('steps', v.split('\n'))} rows="5" /><//>
        <${Field} label="Notas personales"><${Area} value=${r.notes} set=${(v) => up('notes', v)} /><//>
      <//>
      <${Card} title="Precio">
        <div class="grid2"><${Field} label="Precio de venta actual (por lote)"><${Money} value=${r.salePrice} set=${(v) => up('salePrice', v)} /><//>
        <${Field} label="Margen objetivo propio" hint=${'Vacío = usar el general (' + s.settings.defaultMargin + '%)'} error=${err.margin}><${Num} value=${r.targetMargin ?? ''} set=${(v) => up('targetMargin', v === '' ? null : v)} suffix="%" /><//></div>
        <${KV} rows=${[['Costo total (vista previa)', fm(preview.total)], ['Precio sugerido', preview.suggestError || fm(preview.suggested)]]} />
        <${Alerts} list=${preview.alerts} />
      <//>
      <button class="btn primary wide" onClick=${save}>Guardar receta</button>
    </div>`;
  };
})();
