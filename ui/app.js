/* Dulce Balance · ui/app.js — estado de la aplicación, navegación, temas y arranque. */
(function () {
  const { html, useState, useEffect, Icon } = UI;
  const { models: Mo, store: S, theme: T } = DB;
  UI.views = UI.views || {};

  const APP = (window.APP = {
    s: null, stack: [{ tab: 'inicio', view: 'home', p: {} }], rerender: () => {}, saveState: 'ok',
    get route() { return APP.stack[APP.stack.length - 1]; },
    commit(fn, msg, tone) {
      fn(APP.s);
      APP.saveState = 'guardando';
      S.save(APP.s).then((r) => { APP.saveState = r.ok ? 'ok' : 'error'; if (!r.ok) UI.toast('No se pudo guardar localmente: ' + r.error, 'error'); APP.rerender(); });
      if (window.SYNC) SYNC.push();
      if (msg) UI.toast(msg, tone);
      APP.applyTheme();
      APP.rerender();
    },
    go(view, p = {}) { APP.stack.push({ tab: APP.route.tab, view, p }); APP.rerender(); scrollTo(0, 0); },
    replace(view, p = {}) { APP.stack[APP.stack.length - 1] = { tab: APP.route.tab, view, p }; APP.rerender(); },
    back() { if (APP.stack.length > 1) APP.stack.pop(); APP.rerender(); },
    tab(tab, view, p = {}) { const roots = { inicio: 'home', recetas: 'recipes', cotizaciones: 'quotes', agenda: 'agenda', gestion: 'manage' }; APP.stack = [{ tab, view: roots[tab], p: {} }]; if (view) APP.stack.push({ tab, view, p }); APP.rerender(); scrollTo(0, 0); },
    isDark() {
      const m = APP.s.appearance.mode;
      if (m === 'dark') return true; if (m === 'light') return false;
      const host = document.documentElement.getAttribute('data-theme');
      if (host === 'dark') return true; if (host === 'light') return false;
      return matchMedia('(prefers-color-scheme: dark)').matches;
    },
    tokens() { return T.resolve(APP.s.appearance, APP.isDark()).tokens; },
    applyTheme(tokens, ui) {
      const a = APP.s.appearance; tokens = tokens || APP.tokens(); ui = ui || a.ui;
      const st = document.documentElement.style;
      for (const k in tokens) st.setProperty('--' + k, tokens[k]);
      st.setProperty('color-scheme', T.luminance(tokens.bg) < 0.25 ? 'dark' : 'light');
      const fonts = { moderna: "'Plus Jakarta Sans', system-ui, sans-serif", clasica: "'Source Sans 3', 'Segoe UI', Arial, sans-serif", serif: "'Fraunces', Georgia, 'Times New Roman', serif", redondeada: "'Nunito', 'Trebuchet MS', system-ui, sans-serif" };
      st.setProperty('--font', fonts[ui.font] || fonts.moderna);
      st.setProperty('--hfont', ui.font === 'serif' ? fonts.serif : fonts[ui.font] || fonts.moderna);
      st.setProperty('--scale', ui.textScale || 1);
      st.setProperty('--hw', ui.headingWeight || 700);
      const r = { recta: '3px', ligera: '9px', redondeada: '18px' }[ui.cards] || '18px';
      st.setProperty('--radius', r);
      st.setProperty('--shadowA', ui.shadow === 'sin' ? '0' : ui.shadow === 'marcada' ? '0.16' : '0.07');
      const root = document.documentElement;
      root.dataset.density = ui.density || 'estandar';
      root.dataset.anim = ui.animations === false ? 'off' : 'on';
      root.dataset.outline = ui.outline ? 'on' : 'off';
      root.dataset.glass = ui.transparency === false ? 'off' : 'on';
    }
  });

  const TABS = [['inicio', 'Inicio', 'home'], ['recetas', 'Recetas', 'book'], ['cotizaciones', 'Cotizaciones', 'doc'], ['agenda', 'Agenda', 'cal'], ['gestion', 'Gestión', 'grid']];

  function Nav() {
    const cur = APP.route.tab;
    return html`<nav class="tabbar" aria-label="Secciones principales">${TABS.map(([id, label, ic]) => html`<button class=${cur === id ? 'on' : ''} aria-current=${cur === id ? 'page' : undefined} onClick=${() => { UI.haptic(); APP.tab(id); }}><${Icon} n=${ic} s=${22} /><span>${label}</span></button>`)}</nav>`;
  }

  function Root() {
    const [, setTick] = useState(0);
    APP.rerender = () => setTick((t) => t + 1);
    useEffect(() => {
      const mq = matchMedia('(prefers-color-scheme: dark)'); const f = () => APP.applyTheme(); mq.addEventListener('change', f);
      const mo = new MutationObserver(f); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      return () => { mq.removeEventListener('change', f); mo.disconnect(); };
    }, []);
    if (!APP.s) return html`<div class="boot">Cargando…</div>`;
    const r = APP.route; const V = UI.views[r.view] || UI.views.home;
    return html`<div class="app">
      ${!APP.s.settings.onboarded && html`<${UI.views.onboarding} />`}
      <main class="main" key=${APP.stack.length + r.view + (r.p.id || '')}><${V} p=${r.p} /></main>
      <${Nav} /><${UI.Overlays} /></div>`;
  }

  async function boot() {
    let s = await S.load();
    const fresh = !s;
    if (!s) s = Mo.emptyState();
    if (!s.appearance) s.appearance = T.defaultAppearance();
    s.appearance.ui = { ...T.UI_DEFAULTS, ...s.appearance.ui };
    APP.s = s; APP.fresh = fresh;
    APP.applyTheme();
    preact.render(html`<${Root} />`, document.getElementById('root'));
    UI.initDownloads().then(() => APP.rerender());
    if (window.SYNC) SYNC.init();
    // vencimiento automático de cotizaciones
    const today = Mo.today();
    if (s.quotes.some((q) => ['enviada', 'pendiente'].includes(q.status) && q.validUntil && q.validUntil < today))
      APP.commit((st) => st.quotes.forEach((q) => { if (['enviada', 'pendiente'].includes(q.status) && q.validUntil < today) { q.status = 'vencida'; q.history.push({ at: today, text: 'Vencida automáticamente' }); } }));
  }
  window.addEventListener('DOMContentLoaded', () => boot().catch((e) => { document.getElementById('root').innerHTML = '<p style="padding:24px">No se pudo iniciar: ' + String(e).replace(/</g, '&lt;') + '</p>'; console.error(e); }));
})();
