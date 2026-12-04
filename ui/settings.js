/* Dulce Balance · ui/settings.js — Configuración del negocio, documentos PDF, respaldo y apariencia (motor de temas). */
(function () {
  const { html, useState, useRef, Icon, Card, Header, fm, Chips, Field, Text, Area, Money, Num, Sel, Empty, Alerts, KV, clone, Toggle, Seg, Sheet } = UI;
  const { finance: F, models: Mo, store: S, theme: T, money: M } = DB;
  const DAYS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mié'], [4, 'Jue'], [5, 'Vie'], [6, 'Sáb'], [0, 'Dom']];

  function SyncCard() {
    const Y = window.SYNC || {};
    const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [busy, setBusy] = useState(false); const [mode, setMode] = useState('entrar');
    const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { /* el mensaje queda en SYNC.error */ } setBusy(false); APP.rerender(); };
    const LABEL = { apagada: 'Sin sesión', conectando: 'Conectando…', sincronizando: 'Sincronizando…', sincronizada: 'Todo sincronizado', 'sin conexión': 'Sin internet: se sincroniza al volver la conexión', error: 'Error' };
    if (!Y.configured) return html`<${Card} title="Sincronización entre dispositivos" sub="Aún no está activada"><p class="muted small">Cuando se active, podrás entrar con tu cuenta y ver la misma información en tu teléfono y tu computadora.</p><//>`;
    if (!Y.ready) return html`<${Card} title="Sincronización entre dispositivos" sub=${Y.status === 'error' ? 'Error' : 'Cargando…'}>${Y.error && html`<p class="err">${Y.error}</p>`}<//>`;
    if (Y.user) return html`<${Card} title="Sincronización entre dispositivos" sub=${LABEL[Y.status] || Y.status}>
      <p class="small">Sesión iniciada como <b>${Y.user.email || Y.user.name}</b>. Tus cambios se guardan en la nube y aparecen en los demás dispositivos donde entres con la misma cuenta.</p>
      ${Y.error && html`<p class="err">${Y.error}</p>`}
      <div class="actions"><button class="btn ghost" disabled=${busy} onClick=${() => UI.confirm({ title: 'Cerrar sesión', text: 'Tus datos se quedan en este dispositivo y en la nube, pero dejarán de sincronizarse aquí hasta que vuelvas a entrar.', yes: 'Cerrar sesión', onYes: () => run(() => Y.signOut()) })}>Cerrar sesión</button></div>
    <//>`;
    return html`<${Card} title="Sincronización entre dispositivos" sub="Entra con la misma cuenta en tu teléfono y tu computadora para ver la misma información">
      <button class="btn primary wide" disabled=${busy} onClick=${() => run(() => Y.signInGoogle())}>Entrar con Google</button>
      <p class="muted small" style="text-align:center;margin:2px 0">o con correo y contraseña</p>
      <${Seg} value=${mode} set=${setMode} options=${[['entrar', 'Entrar'], ['crear', 'Crear cuenta']]} />
      <div class="grid2">
        <${Field} label="Correo"><input class="in" type="email" autocomplete="email" value=${email} onInput=${(e) => setEmail(e.target.value)} /><//>
        <${Field} label="Contraseña"><input class="in" type="password" autocomplete=${mode === 'crear' ? 'new-password' : 'current-password'} value=${pass} onInput=${(e) => setPass(e.target.value)} /><//>
      </div>
      ${Y.error && html`<p class="err">${Y.error}</p>`}
      <div class="actions"><button class="btn" disabled=${busy || !email || !pass} onClick=${() => run(() => Y.signInEmail(email, pass, mode === 'crear'))}>${mode === 'crear' ? 'Crear cuenta' : 'Entrar'}</button>
      ${mode === 'entrar' && html`<button class="link small" disabled=${busy || !email} onClick=${() => run(async () => { if (await Y.resetPassword(email)) UI.toast('Te enviamos un correo para cambiar tu contraseña'); })}>Olvidé mi contraseña</button>`}</div>
      <p class="muted small">La primera vez que entres, lo que ya tienes en este dispositivo se une con lo que haya en tu cuenta. Nada se borra.</p>
    <//>`;
  }

  UI.views.settings = function Settings() {
    const s = APP.s; const st = s.settings;
    const set = (fn, msg) => APP.commit((x) => fn(x.settings, x), msg);
    const [pdf, setPdf] = useState(false);
    const fileRef = useRef(null);
    const sample = s.quotes[0] || (() => { const d = { ...Mo.newDeal(st), folio: 'COT-MUESTRA', issueDate: Mo.today(), validUntil: Mo.addDays(Mo.today(), 15), deliveryAt: Mo.addDays(Mo.today(), 7) + 'T12:00', client: { name: 'Cliente de muestra', phone: '', email: '', address: '' }, items: [{ ...Mo.newItem(), name: 'Pastel de muestra', qty: 1, unitPrice: 85000, cost: { ingredients: 25000, variable: 6000, labor: 18000, laborMinutes: 180, units: 1, unit: 'pz' } }], fixedCost: 5000 }; return d; })();
    const restore = async (e) => {
      const f = e.target.files[0]; if (!f) return; const txt = await UI.readFile(f, true); const v = S.validateBackup(txt); e.target.value = '';
      if (!v.ok) return UI.toast(v.error, 'error');
      UI.confirm({ title: 'Restaurar respaldo', text: `Respaldo del ${UI.fd((v.exportedAt || '').slice(0, 10))}: ${v.state.recipes.length} recetas, ${v.state.quotes.length} cotizaciones, ${v.state.orders.length} pedidos. Reemplazará TODA la información actual.`, danger: true, yes: 'Restaurar', onYes: () => { APP.commit((x) => { Object.keys(x).forEach((k) => delete x[k]); Object.assign(x, v.state); if (!x.appearance) x.appearance = T.defaultAppearance(); }, 'Respaldo restaurado'); APP.tab('inicio'); } });
    };
    return html`<div><${Header} title="Configuración" back=${APP.back} />
      <${Card} title="Negocio"><div class="grid2">
        <${Field} label="Nombre comercial"><${Text} value=${st.business.name} set=${(v) => set((x) => (x.business.name = v))} /><//>
        <${Field} label="Teléfono"><${Text} value=${st.business.phone} set=${(v) => set((x) => (x.business.phone = v))} /><//>
        <${Field} label="Correo"><${Text} value=${st.business.email} set=${(v) => set((x) => (x.business.email = v))} /><//>
        <${Field} label="Dirección"><${Text} value=${st.business.address} set=${(v) => set((x) => (x.business.address = v))} /><//>
        <${Field} label="Redes sociales" wide><${Text} value=${st.business.social} set=${(v) => set((x) => (x.business.social = v))} placeholder="@mireposteria · facebook.com/mireposteria" /><//></div>
        <${UI.Photo} label="Logotipo" value=${st.business.logo} set=${(v) => set((x) => (x.business.logo = v), 'Logotipo actualizado')} />
      <//>
      <${Card} title="Precios e impuestos"><div class="grid3">
        <${Field} label="Moneda"><${Sel} value=${st.currency} set=${(v) => set((x) => (x.currency = v))} options=${['MXN', 'USD', 'EUR', 'COP', 'ARS', 'CLP', 'PEN', 'GTQ']} /><//>
        <${Field} label="Método de precio predeterminado"><${Sel} value=${st.pricingMode} set=${(v) => set((x) => (x.pricingMode = v))} options=${[['margen', 'Margen objetivo'], ['recargo', 'Recargo sobre costo']]} /><//>
        <${Field} label="Margen objetivo"><${Num} value=${st.defaultMargin} set=${(v) => v < 100 && set((x) => (x.defaultMargin = v))} suffix="%" /><//>
        <${Field} label="Recargo sobre costo"><${Num} value=${st.defaultMarkup} set=${(v) => set((x) => (x.defaultMarkup = v))} suffix="%" /><//>
        <${Field} label="Alerta de margen bajo"><${Num} value=${st.minMarginAlert} set=${(v) => set((x) => (x.minMarginAlert = v))} suffix="%" /><//>
        <${Field} label="Comisión de medios de pago" hint="Se paga sobre el total cobrado"><${Num} value=${st.payCommissionPct} set=${(v) => set((x) => (x.payCommissionPct = v))} suffix="%" /><//>
        <${Field} label="IVA / impuesto trasladado"><${Num} value=${st.taxRate} set=${(v) => set((x) => (x.taxRate = v))} suffix="%" /><//>
        <${Field} label="Anticipo predeterminado"><${Num} value=${st.depositPct} set=${(v) => set((x) => (x.depositPct = v))} suffix="%" /><//>
        <${Field} label="Vigencia de cotizaciones"><${Num} value=${st.quoteValidityDays} set=${(v) => set((x) => (x.quoteValidityDays = v))} suffix="días" /><//>
        <${Field} label="Redondeo comercial" hint="Hacia arriba; importes menores a $200 se redondean al peso"><${Sel} value=${String(st.roundingStep)} set=${(v) => set((x) => (x.roundingStep = Number(v)))} options=${[['0', 'Sin redondeo'], ['1', 'Al peso'], ['5', 'A $5'], ['10', 'A $10'], ['50', 'A $50']]} /><//>
        <${Field} label="Precio desactualizado después de"><${Num} value=${st.staleDays} set=${(v) => set((x) => (x.staleDays = v))} suffix="días" /><//></div>
        <${Toggle} value=${st.applyTaxDefault} set=${(v) => set((x) => (x.applyTaxDefault = v))} label="Cobrar IVA por defecto en nuevas cotizaciones" />
        <p class="muted small">Los impuestos trasladados se cobran aparte y no se cuentan como ingreso del negocio. Tarifas de mano de obra: Gestión › Mano de obra.</p>
      <//>
      <${Card} title="Horarios y capacidad de producción">
        <${Field} label="Días laborales"><${Chips} multi small value=${st.capacity.workDays} set=${(v) => set((x) => (x.capacity.workDays = v))} options=${DAYS} /><//>
        <div class="grid3"><${Field} label="Inicio"><input class="in" type="time" value=${st.capacity.start} onInput=${(e) => set((x) => (x.capacity.start = e.target.value))} /><//><${Field} label="Fin"><input class="in" type="time" value=${st.capacity.end} onInput=${(e) => set((x) => (x.capacity.end = e.target.value))} /><//>
        <${Field} label="Horas disponibles por día"><${Num} value=${st.capacity.hoursPerDay} set=${(v) => set((x) => (x.capacity.hoursPerDay = v))} suffix="h" /><//><${Field} label="Máximo de entregas por día"><${Num} value=${st.capacity.maxOrdersPerDay} set=${(v) => set((x) => (x.capacity.maxOrdersPerDay = v))} /><//><${Field} label="Hornos disponibles"><${Num} value=${st.capacity.ovens} set=${(v) => set((x) => (x.capacity.ovens = v))} /><//></div>
        <p class="muted small">Para días no laborables o vacaciones agrega una actividad «Descanso / vacaciones» en la Agenda.</p>
      <//>
      <${Card} title="Cobro y políticas">
        <${Field} label="Métodos de pago"><${Area} value=${st.paymentMethods} set=${(v) => set((x) => (x.paymentMethods = v))} /><//>
        <${Field} label="Términos y condiciones"><${Area} value=${st.terms} set=${(v) => set((x) => (x.terms = v))} /><//>
        <${Field} label="Política de cancelación"><${Area} value=${st.cancellation} set=${(v) => set((x) => (x.cancellation = v))} /><//>
      <//>
      <${Card} title="Documentos PDF" sub="La identidad de los documentos es independiente de la apariencia de la app">
        <div class="grid3"><${Field} label="Plantilla"><${Sel} value=${s.pdf.template} set=${(v) => APP.commit((x) => (x.pdf.template = v))} options=${[['minimalista', 'Minimalista'], ['elegante', 'Elegante'], ['artesanal', 'Artesanal']]} /><//>
        <${Field} label="Tamaño"><${Sel} value=${s.pdf.size} set=${(v) => APP.commit((x) => (x.pdf.size = v))} options=${[['letter', 'Carta'], ['a4', 'A4']]} /><//>
        <${Field} label="Tipografía"><${Sel} value=${s.pdf.font} set=${(v) => APP.commit((x) => (x.pdf.font = v))} options=${[['helvetica', 'Sans (Helvetica)'], ['times', 'Serif (Times)'], ['courier', 'Monoespaciada (Courier)']]} /><//>
        <${Field} label="Color corporativo"><input class="in color" type="color" value=${s.pdf.color} onInput=${(e) => APP.commit((x) => (x.pdf.color = e.target.value.toUpperCase()))} /><//>
        <${Field} label="Color de acento"><input class="in color" type="color" value=${s.pdf.accent} onInput=${(e) => APP.commit((x) => (x.pdf.accent = e.target.value.toUpperCase()))} /><//>
        <${Field} label="Pie de página"><${Text} value=${s.pdf.footer} set=${(v) => APP.commit((x) => (x.pdf.footer = v))} /><//></div>
        <${Toggle} value=${s.pdf.useAppPalette} set=${(v) => APP.commit((x) => (x.pdf.useAppPalette = v))} label="Usar la paleta de la aplicación" />
        <${Toggle} value=${s.pdf.showPhotos} set=${(v) => APP.commit((x) => (x.pdf.showPhotos = v))} label="Incluir fotografías de referencia" />
        <${UI.Photo} label="Firma digitalizada" value=${s.pdf.signature} set=${(v) => APP.commit((x) => (x.pdf.signature = v))} />
        <p class="muted small">Los documentos siempre usan fondo claro apto para impresión, aunque la app esté en modo oscuro.</p>
        <button class="btn" onClick=${() => setPdf(true)}>Vista previa con ${s.quotes[0] ? s.quotes[0].folio : 'datos de muestra'}</button>
      <//>
      <${SyncCard} />
      <${Card} title="Respaldo y restauración" sub=${'Almacenamiento: ' + S.backend + ' en este navegador · estado: ' + (APP.saveState === 'ok' ? 'guardado' : APP.saveState)}>
        <p class="muted small">El respaldo incluye recetas, registros financieros, fotografías, temas personalizados y configuración.</p>
        <div class="actions"><button class="btn primary" onClick=${() => UI.save('dulce-balance-respaldo-' + Mo.today() + '.json', S.exportBackup(s))}><${Icon} n="down" s=${16} /> Exportar respaldo</button>
        <label class="btn">Restaurar respaldo<input type="file" accept=".json,application/json" hidden ref=${fileRef} onChange=${restore} /></label></div>
      <//>
      <${Card} title="Datos de demostración">
        <div class="actions">${S.hasDemo(s) ? html`<button class="btn danger" onClick=${() => UI.confirm({ title: 'Eliminar datos ficticios', text: 'Solo se borran los registros de demostración.', danger: true, yes: 'Eliminar', onYes: () => APP.commit((x) => S.removeDemo(x), 'Datos ficticios eliminados') })}>Eliminar datos ficticios</button>` : html`<button class="btn" onClick=${() => APP.commit((x) => S.loadDemo(x), 'Datos ficticios cargados')}>Cargar datos ficticios</button>`}
        <button class="btn ghost" onClick=${() => APP.commit((x) => (x.settings.onboarded = false))}>Repetir asistente de bienvenida</button>
        <button class="btn ghost danger-t" onClick=${() => UI.confirm({ title: 'Borrar toda la información', text: (window.SYNC && SYNC.user) ? 'Se eliminan todos los datos de este navegador Y de la nube, en todos tus dispositivos. Exporta un respaldo antes si lo necesitas.' : 'Se eliminan todos los datos guardados en este navegador. Exporta un respaldo antes si lo necesitas.', danger: true, yes: 'Borrar todo', onYes: async () => { await S.clear(); APP.commit((x) => { const e = Mo.emptyState(); Object.keys(x).forEach((k) => delete x[k]); Object.assign(x, e, { appearance: T.defaultAppearance() }); }, 'Información borrada'); APP.tab('inicio'); } })}>Borrar todo</button></div>
      <//>
      <${Card} title="Otras preferencias">
        <${Toggle} value=${st.haptics} set=${(v) => set((x) => (x.haptics = v))} label="Retroalimentación háptica (si el dispositivo la permite)" />
        <${Alerts} list=${[{ tone: 'info', text: 'Notificaciones locales, recordatorios, bloqueo con biometría, calendario nativo y compartir por WhatsApp se implementarán en la app móvil (Etapa 2).' }]} />
      <//>
      ${pdf && html`<${UI.PdfSheet} deal=${sample} mode="cliente" onClose=${() => setPdf(false)} />`}
    </div>`;
  };

  /* ---------- Selector de color ---------- */
  function ColorPicker({ value, onPick, onClose, label }) {
    const a = APP.s.appearance;
    const [hex, setHex] = useState(value); const hsl = T.hexToHsl(hex); const rgb = T.hexToRgb(hex);
    const [txt, setTxt] = useState(value); const [paste, setPaste] = useState(''); const [photo, setPhoto] = useState([]);
    const setH = (h) => { const n = T.normHex(h); if (n) { setHex(n); setTxt(n); } };
    const fromImg = async (e) => { const f = e.target.files[0]; if (!f) return; const url = await UI.shrinkImage(f, 160); const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); setPhoto(T.extractPalette(g.getImageData(0, 0, c.width, c.height).data, 8)); }; img.src = url; };
    const hm = T.harmonies(hex);
    const sw = (c) => html`<button class="sw" style=${`background:${c}`} title=${c} aria-label=${'Usar ' + c} onClick=${() => setH(c)}></button>`;
    return html`<${Sheet} title=${'Color: ' + label} onClose=${onClose} footer=${html`<button class="btn ghost" onClick=${onClose}>Cancelar</button><button class="btn primary" onClick=${() => onPick(hex)}>Usar color</button>`}>
      <div class="cp-prev" style=${`background:${hex}`}><span style=${`color:${T.contrast(hex, '#FFFFFF') > 3 ? '#FFFFFF' : '#000000'}`}>${hex}</span></div>
      <div class="sim-r"><label for="cp-h">Tono (espectro)<b>${Math.round(hsl.h)}°</b></label><input id="cp-h" class="hue" type="range" min="0" max="359" value=${hsl.h} onInput=${(e) => setH(T.hslToHex({ ...hsl, h: +e.target.value }))} /></div>
      <div class="sim-r"><label for="cp-s">Saturación<b>${Math.round(hsl.s)}%</b></label><input id="cp-s" type="range" min="0" max="100" value=${hsl.s} onInput=${(e) => setH(T.hslToHex({ ...hsl, s: +e.target.value }))} /></div>
      <div class="sim-r"><label for="cp-l">Luminosidad<b>${Math.round(hsl.l)}%</b></label><input id="cp-l" type="range" min="0" max="100" value=${hsl.l} onInput=${(e) => setH(T.hslToHex({ ...hsl, l: +e.target.value }))} /></div>
      <div class="grid3"><${Field} label="HEX"><input class="in" value=${txt} onInput=${(e) => { setTxt(e.target.value); setH(e.target.value); }} /><//>
        ${['r', 'g', 'b'].map((k) => html`<${Field} label=${k.toUpperCase()}><input class="in" type="number" min="0" max="255" value=${rgb[k]} onInput=${(e) => setH(T.rgbToHex({ ...rgb, [k]: Math.max(0, Math.min(255, +e.target.value || 0)) }))} /><//>`)}
        <${Field} label="Selector del sistema"><input class="in color" type="color" value=${hex} onInput=${(e) => setH(e.target.value)} /><//></div>
      <div class="row gap wrap"><button class="btn sm ghost" onClick=${() => UI.copy(hex)}>Copiar</button><input class="in sm" placeholder="Pegar HEX" aria-label="Pegar color" value=${paste} onInput=${(e) => { setPaste(e.target.value); setH(e.target.value); }} /><button class="btn sm ghost" onClick=${() => APP.commit((x) => (x.appearance.favColors = [...new Set([hex, ...x.appearance.favColors])].slice(0, 16)), 'Agregado a favoritos')}>☆ Favorito</button></div>
      <h4>Favoritos</h4><div class="sws">${a.favColors.map(sw)}</div>
      ${a.recent.length ? html`<h4>Recientes</h4><div class="sws">${a.recent.map(sw)}</div>` : null}
      <h4>Complementarios</h4><div class="sws">${hm.complementarios.map(sw)}</div>
      <h4>Análogos</h4><div class="sws">${hm.analogos.map(sw)}</div>
      <h4>Monocromáticos</h4><div class="sws">${hm.monocromaticos.map(sw)}</div>
      <h4>Extraer de una fotografía</h4><label class="btn sm ghost">Elegir foto<input type="file" accept="image/*" hidden onChange=${fromImg} /></label>${photo.length ? html`<div class="sws">${photo.map(sw)}</div>` : null}
    <//>`;
  }

  /* ---------- Apariencia ---------- */
  UI.views.appearance = function Appearance() {
    const s = APP.s; const a = s.appearance;
    const all = T.presets().concat(a.custom);
    const cur = all.find((x) => x.id === a.activeId) || all[0];
    const [mode, setMode] = useState(APP.isDark() ? 'dark' : 'light');
    const resolved = (m) => T.resolve(a, m === 'dark').tokens;
    const [draft, setDraft] = useState(() => ({ light: resolved('light'), dark: resolved('dark') }));
    const [hist, setHist] = useState([]);
    const [pick, setPick] = useState(null);
    const [name, setName] = useState('');
    const [ui, setUi] = useState(() => ({ ...a.ui }));
    const imp = useRef(null);
    const tk = draft[mode];
    const change = (patch) => { setHist([...hist.slice(-30), clone(draft)]); setDraft({ ...draft, [mode]: { ...draft[mode], ...patch } }); };
    const dirty = JSON.stringify(draft) !== JSON.stringify({ light: resolved('light'), dark: resolved('dark') });
    const audit = T.audit(tk); const bad = audit.filter((x) => !x.ok);
    const selectTheme = (id) => { APP.commit((x) => (x.appearance.activeId = id)); const ap = { ...a, activeId: id }; setDraft({ light: T.resolve(ap, false).tokens, dark: T.resolve(ap, true).tokens }); setHist([]); };
    const apply = () => APP.commit((x) => {
      const ap = x.appearance; const c = ap.custom.find((y) => y.id === cur.id);
      if (c) { c.light = draft.light; c.dark = draft.dark; } else ap.overrides[cur.id] = { light: diff(draft.light, T.presets().find((p) => p.id === cur.id).light), dark: diff(draft.dark, T.presets().find((p) => p.id === cur.id).dark) };
      ap.recent = [...new Set([...Object.values(draft[mode]).slice(0, 3), ...ap.recent])].slice(0, 12);
    }, 'Cambios aplicados');
    const diff = (x, base) => Object.fromEntries(Object.entries(x).filter(([k, v]) => base[k] !== v));
    const saveNew = () => { const nm = name.trim() || 'Mi tema ' + (a.custom.length + 1); const th = { id: 'th_' + Date.now().toString(36), name: nm, light: draft.light, dark: draft.dark, seed: { primary: draft.light.primary, secondary: draft.light.secondary, accent: draft.light.accent }, created: { light: draft.light, dark: draft.dark } }; APP.commit((x) => { x.appearance.custom.push(th); x.appearance.activeId = th.id; }, 'Tema «' + nm + '» guardado'); setName(''); };
    const restoreOrig = () => UI.confirm({ title: 'Restaurar valores originales', text: 'Se descartan las personalizaciones de este tema.', yes: 'Restaurar', onYes: () => { APP.commit((x) => { const c = x.appearance.custom.find((y) => y.id === cur.id); if (c && c.created) { c.light = c.created.light; c.dark = c.created.dark; } delete x.appearance.overrides[cur.id]; }, 'Tema restaurado'); setTimeout(() => setDraft({ light: resolved('light'), dark: resolved('dark') })); } });
    const simple = (hex) => { const seed = T.fromOneColor(hex); setHist([...hist, clone(draft)]); setDraft({ light: T.build({ ...seed }, false), dark: T.build(seed, true) }); };
    const fromLogo = () => { const logo = s.settings.business.logo; if (!logo) return UI.toast('Primero sube tu logotipo en Configuración', 'error'); const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = Math.min(160, img.width); c.height = Math.round((img.height * c.width) / img.width); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height); const cols = T.extractPalette(g.getImageData(0, 0, c.width, c.height).data, 6).filter((x) => T.hexToHsl(x).l < 92 && T.hexToHsl(x).l > 8); const seed = T.seedFromColors(cols); setHist([...hist, clone(draft)]); setDraft({ light: T.build(seed, false), dark: T.build(seed, true) }); UI.toast('Paleta generada desde el logotipo'); }; img.src = logo; };
    const exportTh = () => UI.save('tema-' + cur.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.json', JSON.stringify(T.exportTheme({ name: cur.name, light: draft.light, dark: draft.dark }, ui), null, 2));
    const importTh = async (e) => { const f = e.target.files[0]; if (!f) return; e.target.value = ''; let o; try { o = JSON.parse(await UI.readFile(f, true)); } catch (x) { return UI.toast('El archivo no es JSON válido', 'error'); } const v = T.validateImport(o); if (!v.ok) return UI.confirm({ title: 'Tema no válido', text: 'No se aplicó ningún cambio.', list: v.errors, yes: 'Entendido', onYes: () => {} }); APP.commit((x) => { x.appearance.custom.push({ ...v.theme, created: { light: v.theme.light, dark: v.theme.dark } }); x.appearance.activeId = v.theme.id; }, 'Tema importado: ' + v.theme.name); };
    const setUiK = (k, v) => { const n = { ...ui, [k]: v }; setUi(n); APP.commit((x) => (x.appearance.ui = n)); };
    const prevStyle = Object.entries(tk).map(([k, v]) => `--${k}:${v}`).join(';');
    return html`<div><${Header} title="Apariencia" sub="Los cambios se ven al instante; los datos del negocio no se modifican" back=${APP.back} />
      <${Card} title="Modo"><${Chips} value=${a.mode} set=${(v) => { APP.commit((x) => (x.appearance.mode = v)); setMode(v === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : v); }} options=${[['light', '☀ Claro'], ['dark', '☾ Oscuro'], ['auto', '◐ Automático (sistema)']]} /><//>
      <${Card} title="Temas" sub="15 prediseñados con variantes claras y oscuras; todos son editables">
        <div class="theme-grid">${all.map((p) => html`<div class=${'theme-sw ' + (p.id === a.activeId ? 'on' : '')}><button onClick=${() => selectTheme(p.id)} aria-pressed=${p.id === a.activeId}><span style=${`background:${(APP.isDark() ? p.dark : p.light).bg}`}><i style=${`background:${(APP.isDark() ? p.dark : p.light).primary}`}></i><i style=${`background:${(APP.isDark() ? p.dark : p.light).secondary}`}></i><i style=${`background:${(APP.isDark() ? p.dark : p.light).accent}`}></i></span>${p.name}</button>
          <button class="star" aria-label=${(a.favorites.includes(p.id) ? 'Quitar de' : 'Marcar como') + ' favorito'} onClick=${() => APP.commit((x) => (x.appearance.favorites = x.appearance.favorites.includes(p.id) ? x.appearance.favorites.filter((y) => y !== p.id) : [...x.appearance.favorites, p.id]))}>${a.favorites.includes(p.id) ? '★' : '☆'}</button></div>`)}</div>
        ${a.custom.some((c) => c.id === cur.id) && html`<div class="row gap wrap"><${Text} value=${cur.name} set=${(v) => APP.commit((x) => (x.appearance.custom.find((y) => y.id === cur.id).name = v))} aria-label="Nombre del tema" /><button class="btn sm ghost" onClick=${() => APP.commit((x) => { const c = clone(cur); c.id = 'th_' + Date.now().toString(36); c.name += ' (copia)'; x.appearance.custom.push(c); x.appearance.activeId = c.id; }, 'Tema duplicado')}>Duplicar</button><button class="btn sm ghost danger-t" onClick=${() => UI.confirm({ title: 'Eliminar tema', danger: true, yes: 'Eliminar', onYes: () => { APP.commit((x) => { x.appearance.custom = x.appearance.custom.filter((y) => y.id !== cur.id); x.appearance.activeId = 'artesanal'; }, 'Tema eliminado'); } })}>Eliminar</button></div>`}
        ${!a.custom.some((c) => c.id === cur.id) && html`<button class="btn sm ghost" onClick=${() => APP.commit((x) => { const c = { id: 'th_' + Date.now().toString(36), name: cur.name + ' (copia)', light: draft.light, dark: draft.dark, seed: cur.seed, created: { light: draft.light, dark: draft.dark } }; x.appearance.custom.push(c); x.appearance.activeId = c.id; }, 'Tema duplicado')}>Duplicar tema</button>`}
        <div class="actions"><button class="btn sm" onClick=${exportTh}>Exportar JSON</button><label class="btn sm">Importar JSON<input type="file" accept=".json,application/json" hidden ref=${imp} onChange=${importTh} /></label></div>
      <//>
      <${Card} title="Modo sencillo" sub="Elige un color principal y se genera toda la paleta (clara y oscura)">
        <div class="row gap wrap"><input class="in color" type="color" value=${draft.light.primary} onInput=${(e) => simple(e.target.value)} aria-label="Color principal" /><button class="btn sm ghost" onClick=${fromLogo}>Generar desde mi logotipo</button></div>
      <//>
      <div class="editor">
        <div class="ed-col">
          <${Card} title="Editor avanzado" right=${html`<${Seg} value=${mode} set=${setMode} options=${[['light', 'Paleta clara'], ['dark', 'Paleta oscura']]} />`}>
            ${T.GROUPS.map(([g, keys]) => html`<details open=${g === 'Colores generales'}><summary>${g}</summary><ul class="tokens">${keys.map(([k, l]) => html`<li><button class="sw" style=${`background:${tk[k]}`} aria-label=${'Editar ' + l} onClick=${() => setPick(k)}></button><span>${l}</span><input class="in sm mono" value=${tk[k]} aria-label=${'HEX de ' + l} onChange=${(e) => { const n = T.normHex(e.target.value); if (n) change({ [k]: n }); else UI.toast('Código HEX inválido', 'error'); }} /></li>`)}</ul></details>`)}
          <//>
          <${Card} title="Contraste (WCAG 2.2 AA)" sub=${bad.length ? bad.length + ' combinación(es) por debajo del mínimo' : '✓ Todas las combinaciones cumplen'}>
            ${bad.length ? html`<ul class="list">${bad.map((b) => html`<li class="li static"><div><b class="tx-warning">! ${b.desc}</b><small class="muted">${M.fmtNum(b.ratio, 2)}:1 · mínimo ${b.min}:1 · ${T.LABEL[b.fg]}</small></div><span class="row gap-s"><span class="sw sm" style=${`background:${b.suggestion}`}></span><button class="btn sm ghost" onClick=${() => change({ [b.fg]: b.suggestion })}>Corregir</button></span></li>`)}</ul>` : null}
            <button class="btn sm" onClick=${() => { setHist([...hist, clone(draft)]); setDraft({ ...draft, [mode]: T.optimize(draft[mode]) }); }}>Optimizar contraste automáticamente</button>
          <//>
        </div>
        <div class="ed-col"><${Card} title="Vista previa en tiempo real" sub="Datos de muestra: no afectan tu información"><${Preview} style=${prevStyle} /><//></div>
      </div>
      <div class="sticky-act"><button class="btn ghost" disabled=${!hist.length} onClick=${() => { setDraft(hist[hist.length - 1]); setHist(hist.slice(0, -1)); }}>Deshacer</button><button class="btn ghost" disabled=${!dirty} onClick=${() => { setDraft({ light: resolved('light'), dark: resolved('dark') }); setHist([]); }}>Cancelar</button><button class="btn ghost" onClick=${restoreOrig}>Restaurar</button><button class="btn primary" disabled=${!dirty} onClick=${apply}>Aplicar</button></div>
      <${Card} title="Guardar como tema propio"><div class="row gap"><${Text} value=${name} set=${setName} placeholder="Nombre del tema" aria-label="Nombre del nuevo tema" /><button class="btn primary" onClick=${saveNew}>Guardar tema</button></div><//>
      <${Card} title="Estilo de la interfaz">
        <div class="grid2"><${Field} label="Tarjetas"><${Chips} small value=${ui.cards} set=${(v) => setUiK('cards', v)} options=${[['recta', 'Rectas'], ['ligera', 'Ligeramente redondeadas'], ['redondeada', 'Redondeadas']]} /><//>
        <${Field} label="Sombras"><${Chips} small value=${ui.shadow} set=${(v) => setUiK('shadow', v)} options=${[['sin', 'Sin sombras'], ['suave', 'Suaves'], ['marcada', 'Marcadas']]} /><//>
        <${Field} label="Tipografía"><${Chips} small value=${ui.font} set=${(v) => setUiK('font', v)} options=${[['moderna', 'Moderna'], ['clasica', 'Clásica'], ['serif', 'Serif'], ['redondeada', 'Redondeada']]} /><//>
        <${Field} label="Grosor de encabezados"><${Chips} small value=${ui.headingWeight} set=${(v) => setUiK('headingWeight', v)} options=${[[500, 'Medio'], [600, 'Seminegrita'], [700, 'Negrita'], [800, 'Extra']]} /><//>
        <${Field} label="Densidad de información"><${Chips} small value=${ui.density} set=${(v) => setUiK('density', v)} options=${[['compacta', 'Compacta'], ['estandar', 'Estándar'], ['amplia', 'Amplia']]} /><//>
        <div class="sim-r"><label for="ts">Tamaño de texto<b>${Math.round(ui.textScale * 100)}%</b></label><input id="ts" type="range" min="0.85" max="1.35" step="0.05" value=${ui.textScale} onInput=${(e) => setUiK('textScale', +e.target.value)} /></div></div>
        <${Toggle} value=${ui.outline} set=${(v) => setUiK('outline', v)} label="Tarjetas con contorno" />
        <${Toggle} value=${ui.animations} set=${(v) => setUiK('animations', v)} label="Animaciones" />
        <${Toggle} value=${ui.transparency} set=${(v) => setUiK('transparency', v)} label="Transparencias (barra inferior translúcida)" />
        <${Toggle} value=${s.settings.haptics} set=${(v) => APP.commit((x) => (x.settings.haptics = v))} label="Retroalimentación háptica" />
        <button class="btn sm ghost" onClick=${() => { setUi({ ...T.UI_DEFAULTS }); APP.commit((x) => (x.appearance.ui = { ...T.UI_DEFAULTS }), 'Estilo restaurado'); }}>Restaurar estilo original</button>
      <//>
      ${pick && html`<${ColorPicker} value=${tk[pick]} label=${T.LABEL[pick]} onClose=${() => setPick(null)} onPick=${(h) => { change({ [pick]: h }); APP.s.appearance.recent = [...new Set([h, ...APP.s.appearance.recent])].slice(0, 12); setPick(null); }} />`}
    </div>`;
  };

  function Preview({ style }) {
    return html`<div class="preview" style=${style}>
      <div class="pv-h"><b>Inicio</b><span class="pv-chip">Mes</span></div>
      <div class="pv-stats"><div class="pv-card"><small>Ventas</small><b style="color:var(--fIncome)">$24,500</b></div><div class="pv-card"><small>Ganancia</small><b style="color:var(--fProfit)">▲ $8,300</b></div><div class="pv-card"><small>Pérdida</small><b style="color:var(--fLoss)">▼ $350</b></div></div>
      <div class="pv-card"><small>¿A dónde va mi dinero?</small><div class="segbar">${[['fIngredients', 6500], ['fVariable', 1700], ['fLabor', 6000], ['fFixed', 2000], ['fProfit', 8300]].map(([t, v]) => html`<span style=${`flex:${v};background:var(--${t})`}></span>`)}</div>
        <div class="pv-bars">${[40, 65, 52, 80, 70].map((h, i) => html`<i style=${`height:${h}%;background:var(--${i % 2 ? 'fIncome' : 'primary'})`}></i>`)}</div></div>
      <div class="pv-card"><small>Calendario</small><div class="pv-cal">${['cConfirmed', 'cPending', 'cDelivered', 'cCancelled', 'cProduction', 'cPurchase', 'cReminder', 'cRest', 'cOverload'].map((t, i) => html`<span><b>${i + 1}</b><i style=${`background:var(--${t})`}></i></span>`)}</div></div>
      <div class="pv-card"><label class="pv-l">Nombre del cliente</label><div class="pv-in">Mariana López</div><div class="pv-row"><span class="pv-sw"></span><span>Cobrar IVA</span></div><div class="pv-prog"><i></i></div></div>
      <div class="pv-card"><b>COT-0012</b> <span class="pv-badge" style="color:var(--success)">✓ Aceptada</span> <span class="pv-badge" style="color:var(--warning)">⏳ Pendiente</span><div class="pv-alert" style="border-color:var(--error);color:var(--error)">✕ El precio es inferior al costo</div><div class="pv-alert" style="border-color:var(--info);color:var(--info)">i Entrega próxima</div></div>
      <div class="pv-row"><button class="pv-btn">Guardar</button><button class="pv-btn2">Cancelar</button></div>
      <div class="pv-tabs"><span class="pv-tab on">Pestaña activa</span><span class="pv-tab">Otra</span></div>
      <div class="pv-nav"><span style="color:var(--iconOn)">● Inicio</span><span style="color:var(--iconOff)">○ Recetas</span><span style="color:var(--iconOff)">○ Agenda</span></div>
    </div>`;
  }
})();
