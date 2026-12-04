/* Dulce Balance · core/units.js
 * Unidades y conversiones. Cada unidad pertenece a una dimensión.
 * Solo se convierte entre dimensiones (volumen↔masa, pieza↔masa) si el
 * ingrediente tiene una equivalencia específica registrada.
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const U = {};

  U.UNITS = {
    g: { dim: 'masa', f: 1, label: 'gramos (g)' },
    kg: { dim: 'masa', f: 1000, label: 'kilogramos (kg)' },
    ml: { dim: 'volumen', f: 1, label: 'mililitros (ml)' },
    l: { dim: 'volumen', f: 1000, label: 'litros (l)' },
    taza: { dim: 'volumen', f: 240, label: 'tazas (240 ml)' },
    cda: { dim: 'volumen', f: 15, label: 'cucharadas (15 ml)' },
    cdta: { dim: 'volumen', f: 5, label: 'cucharaditas (5 ml)' },
    pz: { dim: 'pieza', f: 1, label: 'piezas (pz)' },
    docena: { dim: 'pieza', f: 12, label: 'docenas' },
    cm: { dim: 'longitud', f: 1, label: 'centímetros (cm)' },
    m: { dim: 'longitud', f: 100, label: 'metros (m)' }
  };
  U.BASE = { masa: 'g', volumen: 'ml', pieza: 'pz', longitud: 'cm' };
  U.list = Object.keys(U.UNITS);
  U.dimOf = (unit) => (U.UNITS[unit] ? U.UNITS[unit].dim : null);

  /**
   * Convierte qty de `from` a `to`. `ing` puede aportar:
   *  - density: gramos por mililitro (volumen↔masa)
   *  - gramsPerPiece: gramos por pieza (pieza↔masa)
   * Devuelve { ok, value, error }.
   */
  U.convert = (qty, from, to, ing) => {
    const a = U.UNITS[from], b = U.UNITS[to];
    if (!a || !b) return { ok: false, value: 0, error: 'Unidad desconocida' };
    if (!(qty >= 0)) return { ok: false, value: 0, error: 'Cantidad inválida' };
    if (a.dim === b.dim) return { ok: true, value: (qty * a.f) / b.f };
    // pasar a gramos como dimensión puente
    let grams = null;
    const base = qty * a.f; // en base de su dimensión
    if (a.dim === 'masa') grams = base;
    else if (a.dim === 'volumen' && ing && ing.density > 0) grams = base * ing.density;
    else if (a.dim === 'pieza' && ing && ing.gramsPerPiece > 0) grams = base * ing.gramsPerPiece;
    if (grams === null) return { ok: false, value: 0, error: incompatible(a.dim, b.dim, ing) };
    let out = null;
    if (b.dim === 'masa') out = grams;
    else if (b.dim === 'volumen' && ing && ing.density > 0) out = grams / ing.density;
    else if (b.dim === 'pieza' && ing && ing.gramsPerPiece > 0) out = grams / ing.gramsPerPiece;
    if (out === null) return { ok: false, value: 0, error: incompatible(a.dim, b.dim, ing) };
    return { ok: true, value: out / b.f };
  };
  function incompatible(d1, d2, ing) {
    const n = ing && ing.name ? ` para «${ing.name}»` : '';
    if ((d1 === 'volumen' && d2 === 'masa') || (d1 === 'masa' && d2 === 'volumen'))
      return `No hay equivalencia volumen↔peso${n}. Registra su densidad (g por ml) en el insumo.`;
    if (d1 === 'pieza' || d2 === 'pieza')
      return `No hay equivalencia pieza↔peso${n}. Registra los gramos por pieza en el insumo.`;
    return `Unidades incompatibles (${d1} y ${d2})${n}.`;
  }
  /** Unidades a las que se puede convertir para un ingrediente dado. */
  U.compatibleUnits = (unit, ing) =>
    U.list.filter((u) => U.convert(1, unit, u, ing).ok);

  DB.units = U;
  if (typeof module !== 'undefined') module.exports = U;
})(typeof globalThis !== 'undefined' ? globalThis : this);
