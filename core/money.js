/* Dulce Balance · core/money.js
 * Aritmética monetaria en CENTAVOS enteros (punto fijo, 2 decimales).
 * Regla única de redondeo: mitad alejándose de cero, aplicada al resultado
 * de cada línea (ingrediente, concepto, total). Sin dependencias de la interfaz.
 * Portable a Dart: int centavos + misma función round().
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const M = {};

  /** Redondea un importe en centavos (puede venir fraccionario) a entero. */
  M.round = (c) => {
    if (!isFinite(c)) return 0;
    const s = c < 0 ? -1 : 1;
    return s * Math.round(Math.abs(c) + 1e-7);
  };
  /** Pesos (número o texto "1,234.50") → centavos enteros. */
  M.fromPesos = (p) => {
    if (p === '' || p === null || p === undefined) return 0;
    const n = typeof p === 'number' ? p : Number(String(p).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? M.round(n * 100) : 0;
  };
  M.toPesos = (c) => (c || 0) / 100;
  /** Multiplica centavos por un factor y redondea. */
  M.mul = (c, f) => M.round(c * f);
  /** Porcentaje de un importe (pct en unidades: 16 = 16%). */
  M.pctOf = (c, pct) => M.round((c * pct) / 100);
  M.sum = (arr) => arr.reduce((a, b) => a + (b || 0), 0);
  /** Razón segura (evita división entre cero). */
  M.ratio = (a, b) => (b ? a / b : 0);

  const fmtCache = {};
  M.fmt = (c, currency = 'MXN', opts = {}) => {
    const key = currency + (opts.compact ? 'c' : '') + (opts.decimals ?? 'd');
    if (!fmtCache[key]) {
      try {
        fmtCache[key] = new Intl.NumberFormat('es-MX', {
          style: 'currency', currency,
          minimumFractionDigits: opts.decimals ?? 2, maximumFractionDigits: opts.decimals ?? 2,
          notation: opts.compact ? 'compact' : 'standard'
        });
      } catch (e) {
        fmtCache[key] = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
      }
    }
    return fmtCache[key].format(M.toPesos(c));
  };
  M.fmtPct = (p, d = 1) => (isFinite(p) ? p.toFixed(d).replace('.', '.') + '%' : '—');
  M.fmtNum = (n, d = 2) => {
    if (!isFinite(n)) return '—';
    return new Intl.NumberFormat('es-MX', { maximumFractionDigits: d }).format(n);
  };

  DB.money = M;
  if (typeof module !== 'undefined') module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
