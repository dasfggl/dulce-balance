/* Dulce Balance · core/theme.js
 * Motor de temas centralizado: tokens, utilidades de color, contraste WCAG,
 * generación de paletas, 15 temas prediseñados (claro/oscuro), validación JSON.
 * Sin DOM (salvo extractPalette, que recibe un ImageData ya leído).
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const T = {};

  T.GROUPS = [
    ['Colores generales', [['primary', 'Color primario'], ['secondary', 'Color secundario'], ['accent', 'Color de acento'], ['bg', 'Fondo principal'], ['bg2', 'Fondo secundario'], ['card', 'Tarjetas'], ['border', 'Bordes'], ['divider', 'Divisores'], ['shadow', 'Sombras']]],
    ['Textos e iconos', [['heading', 'Encabezados'], ['text', 'Texto principal'], ['text2', 'Texto secundario'], ['iconOn', 'Iconos activos'], ['iconOff', 'Iconos inactivos']]],
    ['Componentes', [['btn', 'Botón principal'], ['btnText', 'Texto de botón principal'], ['btn2', 'Botón secundario'], ['btn2Text', 'Texto de botón secundario'], ['nav', 'Barra de navegación'], ['tab', 'Pestañas activas'], ['input', 'Campos de texto'], ['switch', 'Interruptores'], ['progress', 'Barras de progreso'], ['selected', 'Elementos seleccionados']]],
    ['Indicadores financieros', [['fIncome', 'Ingresos'], ['fProfit', 'Ganancias'], ['fLoss', 'Pérdidas'], ['fIngredients', 'Insumos'], ['fVariable', 'Costos variables'], ['fLabor', 'Mano de obra'], ['fFixed', 'Costos fijos'], ['fDeposit', 'Anticipos'], ['fBalance', 'Saldos pendientes']]],
    ['Calendario', [['cConfirmed', 'Pedidos confirmados'], ['cPending', 'Pedidos pendientes'], ['cDelivered', 'Pedidos entregados'], ['cCancelled', 'Pedidos cancelados'], ['cProduction', 'Actividades de producción'], ['cPurchase', 'Compras'], ['cReminder', 'Recordatorios'], ['cRest', 'Días de descanso'], ['cOverload', 'Alertas de sobrecarga']]],
    ['Estados generales', [['success', 'Éxito'], ['warning', 'Advertencia'], ['error', 'Error'], ['info', 'Información']]]
  ];
  T.KEYS = T.GROUPS.flatMap((g) => g[1].map((x) => x[0]));
  T.LABEL = Object.fromEntries(T.GROUPS.flatMap((g) => g[1]));

  /* ---------- Utilidades de color ---------- */
  T.isHex = (h) => /^#([0-9a-f]{6})$/i.test(h || '');
  T.normHex = (h) => {
    h = String(h || '').trim();
    if (/^#?[0-9a-f]{3}$/i.test(h)) { h = h.replace('#', ''); return '#' + h.split('').map((c) => c + c).join('').toUpperCase(); }
    if (/^#?[0-9a-f]{6}$/i.test(h)) return ('#' + h.replace('#', '')).toUpperCase();
    return null;
  };
  T.hexToRgb = (h) => { h = T.normHex(h) || '#000000'; return { r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) }; };
  T.rgbToHex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  T.rgbToHsl = ({ r, g, b }) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return { h, s: s * 100, l: l * 100 };
  };
  T.hslToRgb = ({ h, s, l }) => {
    s /= 100; l /= 100; h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    let [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
  };
  T.hexToHsl = (h) => T.rgbToHsl(T.hexToRgb(h));
  T.hslToHex = (hsl) => T.rgbToHex(T.hslToRgb(hsl));
  T.mix = (a, b, t) => { const x = T.hexToRgb(a), y = T.hexToRgb(b); return T.rgbToHex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t }); };
  T.setL = (h, l) => { const c = T.hexToHsl(h); return T.hslToHex({ ...c, l }); };
  T.shift = (h, dh = 0, ds = 0, dl = 0) => { const c = T.hexToHsl(h); return T.hslToHex({ h: c.h + dh, s: clamp(c.s + ds, 0, 100), l: clamp(c.l + dl, 0, 100) }); };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Contraste WCAG 2.2 ---------- */
  T.luminance = (h) => { const { r, g, b } = T.hexToRgb(h); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  T.contrast = (a, b) => { const x = T.luminance(a), y = T.luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  /** Ajusta la luminosidad de `fg` hasta alcanzar `min` contra `bg`, conservando su tono. */
  T.fixContrast = (fg, bg, min = 4.5) => {
    if (T.contrast(fg, bg) >= min) return fg;
    const c = T.hexToHsl(fg); const darker = T.luminance(bg) > 0.4;
    for (let i = 1; i <= 100; i++) {
      const cand = T.hslToHex({ ...c, l: clamp(c.l + (darker ? -i : i), 0, 100) });
      if (T.contrast(cand, bg) >= min) return cand;
    }
    return darker ? '#000000' : '#FFFFFF';
  };
  /** Pares que se validan: [primer plano, fondo, mínimo, descripción]. */
  T.PAIRS = [
    ['text', 'bg', 4.5, 'Texto principal sobre fondo'], ['text', 'card', 4.5, 'Texto principal sobre tarjetas'], ['heading', 'bg', 4.5, 'Encabezados sobre fondo'],
    ['text2', 'card', 4.5, 'Texto secundario sobre tarjetas'], ['text2', 'bg', 4.5, 'Texto secundario sobre fondo'], ['btnText', 'btn', 4.5, 'Texto del botón principal'], ['btn2Text', 'btn2', 4.5, 'Texto del botón secundario'],
    ['iconOn', 'nav', 3, 'Icono activo en navegación'], ['iconOff', 'nav', 3, 'Icono inactivo en navegación'], ['text', 'input', 4.5, 'Texto en campos'],
    ['primary', 'card', 3, 'Color primario sobre tarjetas (componentes)'], ['fProfit', 'card', 3, 'Ganancias sobre tarjetas'], ['fLoss', 'card', 3, 'Pérdidas sobre tarjetas'],
    ['success', 'card', 3, 'Éxito sobre tarjetas'], ['warning', 'card', 3, 'Advertencia sobre tarjetas'], ['error', 'card', 3, 'Error sobre tarjetas'], ['info', 'card', 3, 'Información sobre tarjetas']
  ];
  T.audit = (tokens) => T.PAIRS.map(([fg, bg, min, desc]) => { const r = T.contrast(tokens[fg], tokens[bg]); return { fg, bg, min, desc, ratio: r, ok: r >= min, suggestion: r >= min ? null : T.fixContrast(tokens[fg], tokens[bg], min) }; });
  T.optimize = (tokens) => { const t = { ...tokens }; for (let k = 0; k < 2; k++) for (const [fg, bg, min] of T.PAIRS) t[fg] = T.fixContrast(t[fg], t[bg], min); return t; };

  /* ---------- Armonías ---------- */
  T.harmonies = (hex) => {
    const c = T.hexToHsl(hex);
    return {
      complementarios: [hex, T.hslToHex({ ...c, h: c.h + 180 })],
      analogos: [T.hslToHex({ ...c, h: c.h - 30 }), hex, T.hslToHex({ ...c, h: c.h + 30 })],
      triadicos: [hex, T.hslToHex({ ...c, h: c.h + 120 }), T.hslToHex({ ...c, h: c.h + 240 })],
      monocromaticos: [20, 35, 50, 65, 80].map((l) => T.hslToHex({ ...c, l }))
    };
  };

  /* ---------- Construcción de temas ---------- */
  /**
   * seed = { primary, secondary, accent, bg, ink } → todos los tokens.
   * dark=true genera la variante oscura a partir de la misma semilla.
   */
  T.build = (seed, dark) => {
    const p = seed.primary, s = seed.secondary || T.shift(p, 30), a = seed.accent || T.shift(p, -40);
    const ph = T.hexToHsl(p);
    let t;
    if (!dark) {
      const bg = seed.bg || T.hslToHex({ h: ph.h, s: Math.min(ph.s, 30), l: 97.5 });
      const ink = seed.ink || T.hslToHex({ h: ph.h, s: Math.min(ph.s, 35), l: 18 });
      t = {
        primary: p, secondary: s, accent: a, bg, bg2: seed.bg2 || T.mix(bg, s, 0.22), card: seed.card || '#FFFFFF', border: T.mix(bg, ink, 0.14), divider: T.mix(bg, ink, 0.08), shadow: T.mix(ink, '#000000', 0.4),
        heading: ink, text: ink, text2: T.mix(ink, bg, 0.36), iconOn: p, iconOff: T.mix(ink, bg, 0.5),
        btn: p, btnText: '#FFFFFF', btn2: T.mix('#FFFFFF', s, 0.3), btn2Text: ink, nav: seed.card || '#FFFFFF', tab: p, input: '#FFFFFF', switch: a, progress: p, selected: T.mix('#FFFFFF', s, 0.35)
      };
    } else {
      const bg = seed.darkBg || T.hslToHex({ h: ph.h, s: Math.min(ph.s, 22), l: 9 });
      const card = T.hslToHex({ h: ph.h, s: Math.min(ph.s, 20), l: 14 });
      const ink = T.hslToHex({ h: ph.h, s: Math.min(ph.s, 25), l: 93 });
      const pd = T.fixContrast(T.shift(p, 0, 0, Math.max(0, 62 - ph.l)), card, 4.5);
      const sd = T.fixContrast(s, card, 3);
      t = {
        primary: pd, secondary: sd, accent: T.fixContrast(a, card, 3), bg, bg2: T.mix(bg, '#FFFFFF', 0.04), card, border: T.mix(card, ink, 0.16), divider: T.mix(card, ink, 0.09), shadow: '#000000',
        heading: ink, text: ink, text2: T.mix(ink, card, 0.32), iconOn: pd, iconOff: T.mix(ink, card, 0.45),
        btn: pd, btnText: T.contrast(pd, '#FFFFFF') >= 4.5 ? '#FFFFFF' : T.hslToHex({ h: ph.h, s: 30, l: 10 }), btn2: T.mix(card, sd, 0.22), btn2Text: ink, nav: T.mix(card, '#000000', 0.15), tab: pd, input: T.mix(card, '#000000', 0.25), switch: T.fixContrast(a, card, 3), progress: pd, selected: T.mix(card, sd, 0.28)
      };
    }
    const sem = dark
      ? { success: '#7CCB8E', warning: '#E9B95A', error: '#F08A80', info: '#86B4E8' }
      : { success: '#2F7D45', warning: '#9A6200', error: '#B3261E', info: '#2A62A8' };
    Object.assign(t, sem, {
      fIncome: dark ? '#86B4E8' : '#2A62A8', fProfit: sem.success, fLoss: sem.error,
      fIngredients: T.fixContrast(s, t.card, 3), fVariable: dark ? '#C9A27A' : '#9B6B3C', fLabor: T.fixContrast(a, t.card, 3), fFixed: dark ? '#B4A4D8' : '#6E5A9E', fDeposit: dark ? '#6FC9C1' : '#1F7A72', fBalance: sem.warning,
      cConfirmed: t.primary, cPending: sem.warning, cDelivered: sem.success, cCancelled: dark ? '#8A8A8A' : '#8C8C8C', cProduction: dark ? '#C9A27A' : '#9B6B3C', cPurchase: dark ? '#6FC9C1' : '#1F7A72', cReminder: dark ? '#B4A4D8' : '#6E5A9E', cRest: dark ? '#5A6A60' : '#A8B9A3', cOverload: sem.error
    });
    t.btnText = T.fixContrast(t.btnText, t.btn, 4.5);
    t.iconOff = T.fixContrast(t.iconOff, t.nav, 3);
    t.text2 = T.fixContrast(t.text2, t.bg, 4.5);
    return t;
  };

  T.PRESET_SEEDS = [
    ['artesanal', 'Repostería artesanal', { primary: '#65483E', secondary: '#DCA6A6', accent: '#A8B9A3', bg: '#FAF7F2', bg2: '#E8D8C8', card: '#FFFFFF', ink: '#3B2A24' }],
    ['rosa', 'Rosa pastel', { primary: '#A8546B', secondary: '#F2C4CE', accent: '#9CC5B5', bg: '#FFF7F9', ink: '#3E2530' }],
    ['chocovainilla', 'Chocolate y vainilla', { primary: '#4E3427', secondary: '#E9D8A6', accent: '#C08552', bg: '#FBF6EA', ink: '#2E1F17' }],
    ['pistache', 'Verde pistache', { primary: '#4F6B3A', secondary: '#C9DDB0', accent: '#D9A86C', bg: '#F7FAF2', ink: '#23301A' }],
    ['lavanda', 'Lavanda', { primary: '#6A5A9E', secondary: '#D7CDEF', accent: '#E7B9C8', bg: '#F9F7FD', ink: '#2C2541' }],
    ['fresa', 'Fresa y crema', { primary: '#B0384F', secondary: '#F6C9C9', accent: '#7FB08A', bg: '#FFF8F4', ink: '#3A1C22' }],
    ['caramelo', 'Caramelo', { primary: '#9A5B1E', secondary: '#F0CF9C', accent: '#7B4B2A', bg: '#FFF9EF', ink: '#3A2410' }],
    ['minimal', 'Minimalista', { primary: '#3D3D3D', secondary: '#E4E4E1', accent: '#9A9A94', bg: '#FAFAF8', ink: '#1F1F1F' }],
    ['bn', 'Blanco y negro', { primary: '#111111', secondary: '#DDDDDD', accent: '#555555', bg: '#FFFFFF', card: '#FFFFFF', ink: '#000000' }],
    ['azul', 'Azul elegante', { primary: '#24477A', secondary: '#C7D6EC', accent: '#C9A45C', bg: '#F6F8FC', ink: '#16253D' }],
    ['terracota', 'Terracota', { primary: '#A44A2C', secondary: '#EBC3A8', accent: '#6E8B74', bg: '#FCF6F1', ink: '#3A1D12' }],
    ['negrodorado', 'Negro y dorado', { primary: '#8A6A1F', secondary: '#E8D9A8', accent: '#2B2B2B', bg: '#FBF9F3', ink: '#1A1A1A', darkBg: '#0B0B0B' }],
    ['canela', 'Café y canela', { primary: '#6B4226', secondary: '#E3C4A4', accent: '#B5651D', bg: '#FAF4EE', ink: '#2F1D12' }],
    ['medianoche', 'Azul medianoche', { primary: '#2C3E70', secondary: '#B9C6E4', accent: '#E2A9A0', bg: '#F5F7FB', ink: '#141C33', darkBg: '#0A0F1E' }],
    ['esmeralda', 'Verde esmeralda', { primary: '#1E6B52', secondary: '#B8DDCD', accent: '#D4A373', bg: '#F4FAF7', ink: '#0F2E24' }]
  ];
  T.presets = () => T.PRESET_SEEDS.map(([id, name, seed]) => ({ id, name, builtin: true, seed, light: T.build(seed, false), dark: T.build(seed, true) }));

  /** Modo sencillo: un solo color genera todo el tema. */
  T.fromOneColor = (hex) => {
    const c = T.hexToHsl(hex);
    const primary = T.hslToHex({ ...c, l: clamp(c.l, 25, 45) });
    return { primary, secondary: T.hslToHex({ h: c.h + 25, s: clamp(c.s, 30, 60), l: 82 }), accent: T.hslToHex({ h: c.h + 160, s: clamp(c.s, 20, 45), l: 62 }) };
  };

  T.UI_DEFAULTS = { cards: 'redondeada', shadow: 'suave', outline: false, font: 'moderna', textScale: 1, headingWeight: 700, density: 'estandar', animations: true, transparency: true };
  T.defaultAppearance = () => ({ mode: 'auto', activeId: 'artesanal', custom: [], overrides: {}, favorites: [], favColors: ['#65483E', '#DCA6A6', '#A8B9A3'], recent: [], ui: { ...T.UI_DEFAULTS } });

  /** Tokens efectivos de un tema para un modo. */
  T.resolve = (appearance, isDark) => {
    const all = T.presets().concat(appearance.custom || []);
    const th = all.find((x) => x.id === appearance.activeId) || all[0];
    const base = isDark ? th.dark : th.light;
    const ov = (appearance.overrides[th.id] || {})[isDark ? 'dark' : 'light'] || {};
    return { theme: th, tokens: { ...T.build(th.seed || { primary: base.primary }, isDark), ...base, ...ov } };
  };

  /** Valida un tema importado. Devuelve { ok, theme, errors }. */
  T.validateImport = (obj) => {
    const errors = [];
    if (!obj || typeof obj !== 'object') return { ok: false, errors: ['El archivo no contiene un objeto JSON válido.'] };
    if (obj.app !== 'dulce-balance-theme') errors.push('Falta la marca "app": "dulce-balance-theme".');
    if (!obj.name || typeof obj.name !== 'string') errors.push('Falta el nombre del tema.');
    for (const mode of ['light', 'dark']) {
      if (!obj[mode] || typeof obj[mode] !== 'object') { errors.push(`Falta la paleta "${mode}".`); continue; }
      for (const k of T.KEYS) if (!T.isHex(obj[mode][k])) errors.push(`${mode}.${k} no es un color HEX válido.`);
    }
    if (errors.length) return { ok: false, errors: errors.slice(0, 8) };
    const pick = (o) => Object.fromEntries(T.KEYS.map((k) => [k, T.normHex(o[k])]));
    return { ok: true, errors: [], theme: { id: 'th_' + Date.now().toString(36), name: String(obj.name).slice(0, 40), light: pick(obj.light), dark: pick(obj.dark), seed: { primary: T.normHex(obj.light.primary) }, ui: obj.ui && typeof obj.ui === 'object' ? obj.ui : null } };
  };
  T.exportTheme = (th, ui) => ({ app: 'dulce-balance-theme', version: 1, name: th.name, light: th.light, dark: th.dark, ui });

  /** Extrae colores dominantes de un ImageData (cuantización simple por cubetas). */
  T.extractPalette = (data, n = 6) => {
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 16) {
      if (data[i + 3] < 128) continue;
      const k = (data[i] >> 4) + ',' + (data[i + 1] >> 4) + ',' + (data[i + 2] >> 4);
      const b = buckets.get(k) || { r: 0, g: 0, b: 0, n: 0 };
      b.r += data[i]; b.g += data[i + 1]; b.b += data[i + 2]; b.n++; buckets.set(k, b);
    }
    const sorted = [...buckets.values()].sort((a, b) => b.n - a.n).map((b) => T.rgbToHex({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n }));
    const out = [];
    for (const c of sorted) { if (out.every((o) => colorDist(o, c) > 60)) out.push(c); if (out.length >= n) break; }
    return out;
  };
  function colorDist(a, b) { const x = T.hexToRgb(a), y = T.hexToRgb(b); return Math.sqrt((x.r - y.r) ** 2 + (x.g - y.g) ** 2 + (x.b - y.b) ** 2); }
  /** Propone semilla de tema a partir de colores extraídos (p. ej. del logotipo). */
  T.seedFromColors = (cols) => {
    const sat = cols.slice().sort((a, b) => T.hexToHsl(b).s - T.hexToHsl(a).s);
    const primary = T.hslToHex({ ...T.hexToHsl(sat[0] || '#65483E'), l: clamp(T.hexToHsl(sat[0] || '#65483E').l, 25, 45) });
    return { primary, secondary: T.setL(sat[1] || T.shift(primary, 30), 80), accent: T.setL(sat[2] || T.shift(primary, 150), 60) };
  };

  DB.theme = T;
  if (typeof module !== 'undefined') module.exports = T;
})(typeof globalThis !== 'undefined' ? globalThis : this);
