/* Dulce Balance · core/syncmodel.js
 * Lógica pura de sincronización (sin Firebase ni interfaz), probada en tests/.
 * El estado se parte en documentos: un documento por registro con id
 * (ingredients~ing_x, quotes~q_y…) y uno por sección suelta (settings, pdf…).
 * El valor viaja como texto JSON para evitar límites de Firestore (arreglos
 * anidados, undefined). La conciliación es de tres vías contra la "base"
 * (huella de lo último sincronizado en este dispositivo).
 */
(function (root) {
  const DB = (root.DB = root.DB || {});
  const SM = {};
  const SEP = '~';
  SM.MAX_BYTES = 950000; // Firestore permite ~1 MiB por documento

  SM.hash = (str) => { // cyrb53
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };

  const isRecordList = (v) => Array.isArray(v) && v.every((x) => x && typeof x === 'object' && typeof x.id === 'string' && x.id && !x.id.includes('/'));

  /** Estado → { docId: { k, id, o, v } } */
  SM.toDocs = (state) => {
    const out = {};
    for (const k of Object.keys(state || {})) {
      const val = state[k];
      if (val === undefined) continue;
      if (isRecordList(val) && val.length) {
        val.forEach((rec, o) => { out[k + SEP + rec.id] = { k, id: rec.id, o, v: JSON.stringify(rec) }; });
        out[k + SEP] = { k, id: '', o: 0, v: '"__list__"' }; // marca: la sección es una lista (aunque quede vacía)
      } else if (Array.isArray(val) && !val.length) {
        out[k + SEP] = { k, id: '', o: 0, v: '"__list__"' };
      } else {
        out[k] = { k, id: null, o: 0, v: JSON.stringify(val) };
      }
    }
    return out;
  };

  /** Aplica cambios {docId: doc|null} sobre el estado (lo modifica). */
  SM.apply = (state, ops) => {
    let changed = false;
    for (const docId of Object.keys(ops)) {
      const doc = ops[docId];
      const sep = docId.indexOf(SEP);
      if (sep < 0) { // sección suelta
        if (doc) { state[docId] = JSON.parse(doc.v); changed = true; }
        continue;
      }
      const k = docId.slice(0, sep), id = docId.slice(sep + 1);
      if (!id) { if (doc && !Array.isArray(state[k])) { state[k] = []; changed = true; } continue; }
      if (!Array.isArray(state[k])) state[k] = [];
      const arr = state[k];
      const i = arr.findIndex((x) => x && x.id === id);
      if (!doc) { if (i >= 0) { arr.splice(i, 1); changed = true; } continue; }
      const rec = JSON.parse(doc.v);
      if (i >= 0) arr[i] = rec; else arr.splice(Math.min(Math.max(doc.o | 0, 0), arr.length), 0, rec);
      changed = true;
    }
    return changed;
  };

  /**
   * Conciliación de tres vías.
   * local:  { docId: {v,…} } (del estado actual)
   * remote: { docId: {v,…} } (de la nube)
   * base:   { docId: hash }  (último valor sincronizado en este dispositivo)
   * Devuelve { toLocal: {docId: doc|null}, toPush: [docId], toDelete: [docId], base }
   * Reglas: si sólo un lado cambió desde la base, gana ese lado. Si ambos
   * cambiaron (o no hay base: primera vez en este dispositivo), gana la nube,
   * salvo registros que sólo existen localmente, que se suben.
   */
  SM.reconcile = (local, remote, base) => {
    const toLocal = {}, toPush = [], toDelete = [], nb = {};
    const ids = new Set([...Object.keys(local), ...Object.keys(remote)]);
    for (const id of ids) {
      const L = local[id], R = remote[id], b = base[id];
      const lh = L && SM.hash(L.v), rh = R && SM.hash(R.v);
      if (L && R) {
        if (lh === rh) { nb[id] = lh; continue; }
        const localChanged = b !== undefined && lh !== b, remoteChanged = b === undefined || rh !== b;
        if (localChanged && !remoteChanged) { toPush.push(id); nb[id] = lh; } else { toLocal[id] = R; nb[id] = rh; }
      } else if (L) {
        if (b !== undefined && lh === b) toLocal[id] = null; // se borró en otro dispositivo
        else { toPush.push(id); nb[id] = lh; } // nuevo (o cambiado) aquí
      } else {
        if (b !== undefined && rh === b) toDelete.push(id); // se borró aquí
        else { toLocal[id] = R; nb[id] = rh; } // nuevo en otro dispositivo
      }
    }
    return { toLocal, toPush, toDelete, base: nb };
  };

  /** Diferencia entre dos mapas de documentos (para subir cambios locales). */
  SM.diff = (prev, next) => {
    const put = [], del = [];
    for (const id of Object.keys(next)) if (!prev[id] || prev[id].v !== next[id].v) put.push(id);
    for (const id of Object.keys(prev)) if (!next[id]) del.push(id);
    return { put, del };
  };

  DB.syncmodel = SM;
  if (typeof module !== 'undefined') module.exports = SM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
