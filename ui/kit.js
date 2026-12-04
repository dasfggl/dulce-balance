/* Dulce Balance · ui/kit.js — componentes de interfaz reutilizables (Preact + htm). */
(function () {
  const { h, Fragment } = preact;
  const { useState, useEffect, useRef, useMemo } = preactHooks;
  const html = htm.bind(h);
  const { money: M, models: Mo, units: U } = DB;
  const K = (window.UI = window.UI || {});
  K.views = K.views || {};
  K.html = html; K.useState = useState; K.useEffect = useEffect; K.useRef = useRef; K.useMemo = useMemo; K.Fragment = Fragment;

  /* ---------- Iconos (trazo minimalista) ---------- */
  const P = {
    home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10', book: 'M5 4.5h10.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10.5', doc: 'M6.5 3.5h7l4 4v13h-11zM13.5 3.5v4h4M9 12h6M9 15.5h6', cal: 'M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5v4M15.5 3.5v4',
    grid: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z', plus: 'M12 5v14M5 12h14', back: 'M14.5 5.5 8 12l6.5 6.5', search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20', trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13', edit: 'M4.5 19.5l1-4L15.5 5.5l3 3-10 10zM13.5 7.5l3 3',
    copy: 'M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4', check: 'M5 12.5l4.5 4.5L19 7.5', x: 'M6 6l12 12M18 6 6 18', chev: 'M9.5 5.5 16 12l-6.5 6.5', star: 'M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z', down: 'M12 4v11M7 10.5l5 5 5-5M5 19.5h14',
    share: 'M8.5 13.5l7-4M8.5 10.5l7 4M6.5 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17.5 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17.5 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', alert: 'M12 4 2.5 20h19zM12 10v4.5M12 17.2v.3', box: 'M4 8l8-4 8 4v8.5l-8 4-8-4zM4 8l8 4 8-4M12 12v8.5', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6',
    truck: 'M3 6.5h11v9H3zM14 9.5h4l3 3v3h-7M7 18.5a1.8 1.8 0 1 0 0-.1M17 18.5a1.8 1.8 0 1 0 0-.1', coins: 'M12 9c4.1 0 7.5-1.3 7.5-3S16.1 3 12 3 4.5 4.3 4.5 6 7.9 9 12 9zM4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6', clock: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 7.5V12l3 2', tool: 'M14.5 5.5a4 4 0 0 0 4.9 4.9l-9 9a2 2 0 0 1-2.8-2.8l9-9a4 4 0 0 0-2.1-2.1z', chart: 'M4.5 19.5h15M7 16v-5M11 16V7M15 16v-3M19 16V9',
    calc: 'M6 3.5h12v17H6zM8.5 6.5h7v3h-7zM9 13h.1M12 13h.1M15 13h.1M9 16.5h.1M12 16.5h.1M15 16.5h.1', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4.4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
    palette: 'M12 20.5a8.5 8.5 0 1 1 8.5-8.5c0 2.2-1.8 3-3.5 3H15a1.8 1.8 0 0 0-1.3 3.1c.6.6.3 2.4-1.7 2.4zM7.5 12h.1M10 8h.1M14.5 8h.1M17 11.5h.1', cart: 'M3.5 4.5h2l2.2 10.5h10l2-7.5H6.6M9 19.5a1.3 1.3 0 1 0 0-.1M17 19.5a1.3 1.3 0 1 0 0-.1', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5v2M12 19.5v2M4.5 12h-2M21.5 12h-2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4', moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
    auto: 'M12 20.5a8.5 8.5 0 1 0 0-17zM12 3.5a8.5 8.5 0 0 0 0 17', info: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 11v5.5M12 7.8v.2', up: 'M6.5 14.5 12 9l5.5 5.5', dn: 'M6.5 9.5 12 15l5.5-5.5', eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', eyeoff: 'M4 4l16 16M10 6a9 9 0 0 1 2-.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.3M6.4 7.6C3.9 9.3 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.2-1', cake: 'M4 20h16M5 20v-7h14v7M5 16c2 1 3.5 1 5 0s3 1 5 0 3-1 4 0M12 13V9M12 6.5c.8 0 1.2-.8 1.2-1.5S12 3 12 3s-1.2 1.3-1.2 2 .4 1.5 1.2 1.5z', pay: 'M3 7h18v10H3zM3 10.5h18M7 14h3'
  };
  K.Icon = ({ n, s = 20, label }) => html`<svg class="ico" width=${s} height=${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden=${label ? undefined : 'true'} role=${label ? 'img' : undefined} aria-label=${label}><path d=${P[n] || P.info} /></svg>`;

  /* ---------- Utilidades ---------- */
  K.cls = (...a) => a.filter(Boolean).join(' ');
  K.clone = (x) => JSON.parse(JSON.stringify(x));
  K.haptic = () => { try { if (APP.s.settings.haptics && navigator.vibrate) navigator.vibrate(8); } catch (e) {} };
  K.fm = (c, o) => M.fmt(c, APP.s.settings.currency, o);
  K.fd = (iso, long) => { if (!iso) return '—'; const d = new Date(iso.length > 10 ? iso : iso + 'T12:00'); if (isNaN(d)) return iso; return d.toLocaleDateString('es-MX', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }) + (iso.length > 10 && long !== 'd' ? ' · ' + iso.slice(11, 16) : ''); };
  K.readFile = (file, asText) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; asText ? r.readAsText(file) : r.readAsDataURL(file); });
  /** Reduce una imagen a máx. `max` px y la devuelve como JPEG/PNG dataURL. */
  K.shrinkImage = (file, max = 900) => new Promise(async (res) => {
    const url = await K.readFile(file);
    const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82)); }; img.onerror = () => res(null); img.src = url;
  });

  /* ---------- Toasts y confirmaciones ---------- */
  let toastSet = null, modalSet = null;
  K.toast = (text, tone = 'success') => toastSet && toastSet({ text, tone, k: Date.now() });
  K.confirm = (opts) => modalSet && modalSet(opts);
  K.Overlays = () => {
    const [t, setT] = useState(null); const [m, setM] = useState(null);
    toastSet = setT; modalSet = setM;
    useEffect(() => { if (!t) return; const id = setTimeout(() => setT(null), 3200); return () => clearTimeout(id); }, [t]);
    return html`
      ${t && html`<div class=${'toast tone-' + t.tone} role="status" aria-live="polite"><${K.Icon} n=${t.tone === 'error' ? 'alert' : 'check'} s=${18} /> ${t.text}</div>`}
      ${m && html`<div class="scrim" onClick=${() => setM(null)}><div class="dialog" role="alertdialog" aria-modal="true" onClick=${(e) => e.stopPropagation()}>
        <h3>${m.title || '¿Confirmas?'}</h3>${m.text && html`<p class="muted">${m.text}</p>`}${m.list && html`<ul class="dlist">${m.list.map((x) => html`<li>${x}</li>`)}</ul>`}
        <div class="row end gap"><button class="btn ghost" onClick=${() => setM(null)}>${m.cancel || 'Cancelar'}</button><button class=${'btn ' + (m.danger ? 'danger' : 'primary')} onClick=${() => { setM(null); K.haptic(); m.onYes(); }}>${m.yes || 'Confirmar'}</button></div>
      </div></div>`}`;
  };

  /* ---------- Contenedores ---------- */
  K.Header = ({ title, sub, back, actions }) => html`<header class="hdr">
    ${back && html`<button class="iconbtn" aria-label="Regresar" onClick=${back}><${K.Icon} n="back" /></button>`}
    <div class="hdr-t"><h1>${title}</h1>${sub && html`<p class="muted small">${sub}</p>`}</div>
    <div class="row gap-s">${actions}</div></header>`;
  K.Card = ({ title, right, children, cls, sub }) => html`<section class=${K.cls('card', cls)}>${(title || right) && html`<div class="card-h"><div><h2>${title}</h2>${sub && html`<p class="muted small">${sub}</p>`}</div>${right}</div>`}${children}</section>`;
  K.Sheet = ({ title, onClose, children, footer, wide }) => {
    useEffect(() => { const f = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
    return html`<div class="scrim" onClick=${onClose}><div class=${K.cls('sheet', wide && 'wide')} role="dialog" aria-modal="true" aria-label=${title} onClick=${(e) => e.stopPropagation()}>
      <div class="sheet-h"><h3>${title}</h3><button class="iconbtn" aria-label="Cerrar" onClick=${onClose}><${K.Icon} n="x" /></button></div>
      <div class="sheet-b">${children}</div>${footer && html`<div class="sheet-f">${footer}</div>`}</div></div>`;
  };
  K.Empty = ({ text, action, icon = 'box' }) => html`<div class="empty"><${K.Icon} n=${icon} s=${30} /><p>${text}</p>${action}</div>`;
  K.Badge = ({ tone = 'info', icon, children }) => html`<span class=${'badge tone-' + tone}>${icon && html`<span aria-hidden="true">${icon}</span>`}${children}</span>`;
  K.Demo = ({ x }) => (x && x.demo ? html`<span class="badge demo" title="Dato ficticio de demostración">Ficticio</span>` : null);
  K.QStatus = ({ st }) => { const d = Mo.QUOTE_STATUS[st] || {}; return html`<${K.Badge} tone=${d.tone} icon=${d.icon}>${d.label}<//>`; };
  K.OStatus = ({ st }) => { const d = Mo.ORDER_STATUS[st] || {}; return html`<${K.Badge} tone=${d.tone} icon=${d.icon}>${d.label}<//>`; };
  K.Alerts = ({ list }) => (list && list.length ? html`<ul class="alerts">${list.map((a) => html`<li class=${'tone-' + (a.tone || 'warning')}><span aria-hidden="true">${a.tone === 'error' ? '✕' : a.tone === 'info' ? 'i' : '!'}</span><span>${a.text || a}</span></li>`)}</ul>` : null);
  K.Stat = ({ label, value, tone, sub, onClick, token }) => html`<button class="stat" onClick=${onClick} disabled=${!onClick} style=${token ? `--st:var(--${token})` : ''}>
    <span class="stat-l">${label}</span><span class=${K.cls('stat-v', tone && 'tx-' + tone)}>${value}</span>${sub && html`<span class="stat-s">${sub}</span>`}</button>`;
  K.KV = ({ rows }) => html`<dl class="kv">${rows.filter(Boolean).map(([k, v, cls]) => html`<div class=${cls || ''}><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`;

  /* ---------- Formularios ---------- */
  let fid = 0;
  K.Field = ({ label, hint, children, error, wide }) => { const id = useMemo(() => 'f' + ++fid, []); const kids = Array.isArray(children) ? children : [children]; const first = kids[0]; if (first && first.props && !first.props.id) first.props.id = id; return html`<div class=${K.cls('field', wide && 'wide', error && 'has-err')}><label for=${(first && first.props && first.props.id) || id}>${label}</label>${children}${hint && html`<small class="muted">${hint}</small>`}${error && html`<small class="err" role="alert">${error}</small>`}</div>`; };
  K.Text = ({ value, set, ...p }) => html`<input class="in" value=${value ?? ''} onInput=${(e) => set(e.target.value)} ...${p} />`;
  K.Area = ({ value, set, ...p }) => html`<textarea class="in" rows="3" value=${value ?? ''} onInput=${(e) => set(e.target.value)} ...${p}></textarea>`;
  K.Num = ({ value, set, min = 0, step = 'any', suffix, ...p }) => html`<div class="in-wrap"><input class="in" type="number" inputmode="decimal" min=${min} step=${step} value=${value ?? ''} onInput=${(e) => { const v = e.target.value === '' ? '' : Number(e.target.value); set(v); }} ...${p} />${suffix && html`<span class="suf">${suffix}</span>`}</div>`;
  /** Importe en pesos para el usuario, centavos en el modelo. */
  K.Money = ({ value, set, ...p }) => {
    const [txt, setTxt] = useState(value ? String(value / 100) : value === 0 ? '' : '');
    useEffect(() => { if (M.fromPesos(txt) !== value) setTxt(value ? String(value / 100) : ''); }, [value]);
    return html`<div class="in-wrap"><span class="pre">$</span><input class="in" type="number" inputmode="decimal" min="0" step="0.01" value=${txt} onInput=${(e) => { setTxt(e.target.value); set(M.fromPesos(e.target.value)); }} ...${p} /></div>`;
  };
  K.Sel = ({ value, set, options, ...p }) => html`<select class="in" value=${value} onChange=${(e) => set(e.target.value)} ...${p}>${options.map((o) => (Array.isArray(o) ? html`<option value=${o[0]}>${o[1]}</option>` : html`<option value=${o}>${o}</option>`))}</select>`;
  K.Chips = ({ value, set, options, multi, small }) => html`<div class=${K.cls('chips', small && 'sm')} role=${multi ? 'group' : 'radiogroup'}>${options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; const on = multi ? (value || []).includes(v) : value === v; return html`<button type="button" class=${K.cls('chip', on && 'on')} role=${multi ? 'checkbox' : 'radio'} aria-checked=${on} onClick=${() => set(multi ? (on ? value.filter((x) => x !== v) : [...(value || []), v]) : v)}>${on && multi ? '✓ ' : ''}${l}</button>`; })}</div>`;
  K.Toggle = ({ value, set, label }) => html`<label class="tgl"><input type="checkbox" role="switch" checked=${!!value} onChange=${(e) => set(e.target.checked)} /><span class="tgl-ui" aria-hidden="true"></span><span>${label}</span></label>`;
  K.Search = ({ value, set, ph = 'Buscar…' }) => html`<div class="search"><${K.Icon} n="search" s=${18} /><input class="in" type="search" placeholder=${ph} aria-label=${ph} value=${value} onInput=${(e) => set(e.target.value)} /></div>`;
  K.Seg = ({ value, set, options }) => html`<div class="seg" role="tablist">${options.map(([v, l]) => html`<button role="tab" aria-selected=${value === v} class=${value === v ? 'on' : ''} onClick=${() => set(v)}>${l}</button>`)}</div>`;
  K.Photo = ({ value, set, label = 'Fotografía' }) => html`<div class="photo">${value ? html`<img src=${value} alt=${label} /><button class="btn ghost sm" onClick=${() => set('')}>Quitar</button>` : null}<label class="btn ghost sm"><${K.Icon} n="plus" s=${16} /> ${value ? 'Cambiar' : 'Agregar'} ${label.toLowerCase()}<input type="file" accept="image/*" hidden onChange=${async (e) => { const f = e.target.files[0]; if (f) set(await K.shrinkImage(f)); }} /></label></div>`;

  /* ---------- Descargas (capacidad del visor) ---------- */
  let dl = null; K.downloadsReady = false;
  K.initDownloads = async () => { try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dl = null; } K.downloadsReady = !!dl || typeof Blob === 'function'; };
  K.save = async (filename, data) => {
    if (!dl) {
      try {
        const blob = data instanceof Blob ? data : new Blob([data], { type: /\.json$/i.test(filename) ? 'application/json' : /\.csv$/i.test(filename) ? 'text/csv;charset=utf-8' : 'application/octet-stream' });
        const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type }) : null;
        if (file && navigator.canShare && navigator.share && /iPhone|iPad|iPod/i.test(navigator.userAgent) && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); K.toast('Archivo listo: ' + filename); return true; }
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
        K.toast('Archivo listo: ' + filename); return true;
      } catch (e) { if (e && e.name === 'AbortError') { K.toast('Descarga cancelada', 'error'); return false; } K.toast('No se pudo descargar el archivo en este navegador.', 'error'); return false; }
    }
    try { await dl.save({ filename, data }); K.toast('Archivo listo: ' + filename); return true; }
    catch (e) { const c = e && e.code; K.toast(c === 'declined' ? 'Descarga cancelada' : c === 'host_unavailable' ? 'Esta app no puede guardar archivos; ábrelo en un navegador.' : 'No se pudo descargar (' + (c || 'error') + ')', 'error'); return false; }
  };
  K.csv = (rows) => '﻿' + rows.map((r) => r.map((v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
  K.copy = async (text) => { try { await navigator.clipboard.writeText(text); K.toast('Copiado al portapapeles'); } catch (e) { K.toast('No se pudo copiar automáticamente; selecciona el texto y cópialo.', 'error'); } };

  /* ---------- Gráficas SVG ---------- */
  K.Donut = ({ segs, size = 170, center, sub }) => {
    const total = segs.reduce((a, s) => a + Math.max(s.v, 0), 0) || 1; const r = 62, C = 2 * Math.PI * r; let acc = 0;
    return html`<svg viewBox="0 0 170 170" width=${size} height=${size} role="img" aria-label=${'Gráfica de dona: ' + segs.map((s) => s.label + ' ' + Math.round((Math.max(s.v, 0) / total) * 100) + '%').join(', ')}>
      <circle cx="85" cy="85" r=${r} fill="none" stroke="var(--divider)" stroke-width="22" />
      ${segs.map((s) => { const f = Math.max(s.v, 0) / total; const el = html`<circle cx="85" cy="85" r=${r} fill="none" stroke=${'var(--' + s.token + ')'} stroke-width="22" stroke-dasharray=${`${Math.max(f * C - 2, 0)} ${C}`} stroke-dashoffset=${-acc * C} transform="rotate(-90 85 85)" class="arc" />`; acc += f; return el; })}
      <text x="85" y="82" text-anchor="middle" class="d-c" fill="var(--heading)">${center}</text><text x="85" y="102" text-anchor="middle" class="d-s" fill="var(--text2)">${sub}</text></svg>`;
  };
  K.SegBar = ({ segs }) => { const total = segs.reduce((a, s) => a + Math.max(s.v, 0), 0) || 1; return html`<div class="segbar" role="img" aria-label="Barra segmentada">${segs.map((s) => html`<span style=${`flex:${Math.max(s.v, 0) / total};background:var(--${s.token})`} title=${s.label}></span>`)}</div>`; };
  K.Legend = ({ segs, total }) => html`<ul class="legend">${segs.map((s) => html`<li><i style=${`background:var(--${s.token})`} aria-hidden="true"></i><span>${s.label}</span><b class="num">${K.fm(s.v)}</b><span class="muted num">${total ? Math.round((s.v / total) * 100) + '%' : ''}</span></li>`)}</ul>`;
  /** Barras agrupadas: data=[{label, values:[...]}], series=[{label, token}] */
  K.Bars = ({ data, series, height = 180, money = true }) => {
    const max = Math.max(1, ...data.flatMap((d) => d.values.map((v) => Math.abs(v)))); const hasNeg = data.some((d) => d.values.some((v) => v < 0));
    const W = Math.max(300, data.length * (series.length * 14 + 18)), H = height, pad = 26, base = hasNeg ? H / 2 : H - pad; const scale = (hasNeg ? H / 2 - 14 : H - pad - 12) / max;
    const ticks = [max, max / 2].map((v) => ({ v, y: base - v * scale }));
    return html`<div class="chart-x"><svg viewBox=${`0 0 ${W + 40} ${H}`} width="100%" height=${H} role="img" aria-label="Gráfica de barras" preserveAspectRatio="none">
      ${ticks.map((t) => html`<line x1="40" x2=${W + 40} y1=${t.y} y2=${t.y} stroke="var(--divider)" /><text x="36" y=${t.y + 4} text-anchor="end" class="ax">${money ? K.fm(t.v, { compact: true, decimals: 0 }) : Math.round(t.v)}</text>`)}
      <line x1="40" x2=${W + 40} y1=${base} y2=${base} stroke="var(--border)" />
      ${data.map((d, i) => { const gx = 40 + i * (W / data.length) + 8; return html`<g>${d.values.map((v, j) => html`<rect x=${gx + j * 13} y=${v >= 0 ? base - v * scale : base} width="11" height=${Math.max(Math.abs(v) * scale, v ? 1 : 0)} rx="3" fill=${'var(--' + series[j].token + ')'}><title>${d.label} · ${series[j].label}: ${money ? K.fm(v) : v}</title></rect>`)}<text x=${gx + (series.length * 13) / 2} y=${H - 8} text-anchor="middle" class="ax">${d.label}</text></g>`; })}
    </svg></div>`;
  };
  K.Line = ({ points, token = 'primary', height = 150, money = true }) => {
    if (!points.length) return html`<p class="muted small">Sin datos</p>`;
    const vals = points.map((p) => p.v); const max = Math.max(...vals), min = Math.min(0, ...vals); const W = 320, H = height, l = 44, b = 22;
    const x = (i) => l + (points.length === 1 ? (W - l) / 2 : (i * (W - l - 10)) / (points.length - 1)); const y = (v) => H - b - ((v - min) / (max - min || 1)) * (H - b - 12);
    const d = points.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.v).toFixed(1)).join(' ');
    return html`<svg viewBox=${`0 0 ${W} ${H}`} width="100%" height=${H} role="img" aria-label="Gráfica de línea">
      ${[max, (max + min) / 2, min].map((v) => html`<line x1=${l} x2=${W} y1=${y(v)} y2=${y(v)} stroke="var(--divider)" /><text x=${l - 4} y=${y(v) + 4} text-anchor="end" class="ax">${money ? K.fm(v, { compact: true, decimals: 0 }) : M.fmtNum(v, 1)}</text>`)}
      <path d=${d + ` L${x(points.length - 1)} ${y(min)} L${x(0)} ${y(min)} Z`} fill=${'var(--' + token + ')'} opacity="0.12" />
      <path d=${d} fill="none" stroke=${'var(--' + token + ')'} stroke-width="2.4" stroke-linejoin="round" />
      ${points.map((p, i) => html`<circle cx=${x(i)} cy=${y(p.v)} r=${i === points.length - 1 ? 4.5 : 2.5} fill=${'var(--' + token + ')'}><title>${p.label}: ${money ? K.fm(p.v) : p.v}</title></circle>`)}
      ${points.map((p, i) => (points.length <= 8 || i % Math.ceil(points.length / 6) === 0 ? html`<text x=${x(i)} y=${H - 5} text-anchor="middle" class="ax">${p.label}</text>` : null))}
    </svg>`;
  };
  K.HBars = ({ rows, token = 'primary', money = true }) => { const max = Math.max(1, ...rows.map((r) => Math.abs(r.v))); return html`<ul class="hbars">${rows.map((r) => html`<li><span class="hb-l">${r.label}</span><span class="hb-t"><span style=${`width:${(Math.abs(r.v) / max) * 100}%;background:var(--${r.v < 0 ? 'fLoss' : r.token || token})`}></span></span><b class="num">${money ? K.fm(r.v) : r.v}${r.v < 0 ? ' ▼' : ''}</b></li>`)}</ul>`; };
  K.Meter = ({ ratio, label }) => html`<div class="meter" role="meter" aria-valuenow=${Math.round(ratio * 100)} aria-valuemin="0" aria-valuemax="100" aria-label=${label}><span style=${`width:${Math.min(ratio, 1) * 100}%;background:var(--${ratio > 1 ? 'cOverload' : ratio > 0.85 ? 'warning' : 'progress'})`}></span></div>`;
})();
