/* Dulce Balance · ui/sync.js — sincronización en la nube con Firebase
 * (inicio de sesión con Google o correo, datos en Firestore por usuario).
 * Sin configuración en firebase-config.js, la app funciona sólo en local.
 */
(function () {
  const SM = DB.syncmodel;
  const cfg = window.DULCE_FIREBASE_CONFIG;
  const SY = (window.SYNC = {
    configured: !!(cfg && cfg.apiKey && cfg.projectId),
    ready: false, user: null, status: 'apagada', error: '', online: navigator.onLine
  });
  const LIBS = ['lib/firebase-app-compat.js', 'lib/firebase-auth-compat.js', 'lib/firebase-firestore-compat.js'];
  const DEV_KEY = 'dulce-balance.device';
  let device = ''; try { device = localStorage.getItem(DEV_KEY) || ''; if (!device) { device = 'dev_' + Math.random().toString(36).slice(2, 10); localStorage.setItem(DEV_KEY, device); } } catch (e) { device = 'dev_' + Math.random().toString(36).slice(2, 10); }

  let auth = null, fs = null, col = null, unsub = null, uid = null;
  let pushed = {}, base = {}, reconciled = false, pushTimer = null, baseTimer = null;
  const ui = () => { try { window.APP && APP.rerender(); } catch (e) {} };
  const setStatus = (st, err) => { SY.status = st; SY.error = err || ''; ui(); };
  const baseKey = () => 'dulce-balance.sync-base.' + uid;
  const loadBase = () => { try { return JSON.parse(localStorage.getItem(baseKey()) || '{}'); } catch (e) { return {}; } };
  const saveBase = () => { clearTimeout(baseTimer); baseTimer = setTimeout(() => { try { localStorage.setItem(baseKey(), JSON.stringify(base)); } catch (e) {} }, 400); };
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });
  const errText = (e) => {
    const c = (e && e.code) || '';
    const map = {
      'auth/popup-closed-by-user': 'Cerraste la ventana de Google antes de terminar.',
      'auth/cancelled-popup-request': 'Se canceló el inicio de sesión.',
      'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes o entra con correo.',
      'auth/unauthorized-domain': 'Este sitio no está autorizado en Firebase (Authentication → Settings → Authorized domains).',
      'auth/invalid-email': 'El correo no es válido.',
      'auth/missing-password': 'Escribe tu contraseña.',
      'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
      'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Usa «Entrar».',
      'auth/invalid-credential': 'Correo o contraseña incorrectos.',
      'auth/wrong-password': 'Correo o contraseña incorrectos.',
      'auth/user-not-found': 'No hay cuenta con ese correo. Usa «Crear cuenta».',
      'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
      'auth/network-request-failed': 'Sin conexión a internet.',
      'auth/operation-not-allowed': 'Este método de inicio de sesión no está activado en Firebase.',
      'permission-denied': 'La nube rechazó el acceso. Revisa las reglas de Firestore.'
    };
    return map[c] || (e && e.message) || String(e);
  };

  SY.init = async () => {
    if (!SY.configured) return;
    try {
      for (const src of LIBS) await loadScript(src);
      const app = firebase.initializeApp(cfg);
      auth = firebase.auth(app);
      fs = firebase.firestore(app);
      if (cfg.emulator) { auth.useEmulator('http://' + cfg.emulator + ':9099'); fs.useEmulator(cfg.emulator, 8080); } // sólo para pruebas
      try { await fs.enablePersistence({ synchronizeTabs: true }); } catch (e) { /* sin caché persistente: sigue en memoria */ }
      try { await auth.getRedirectResult(); } catch (e) { setStatus('error', errText(e)); }
      SY.ready = true; ui();
      auth.onAuthStateChanged((u) => { if (u) start(u); else stop(); });
      addEventListener('online', () => { SY.online = true; ui(); });
      addEventListener('offline', () => { SY.online = false; ui(); });
    } catch (e) { SY.ready = false; setStatus('error', 'No se pudo iniciar la sincronización: ' + errText(e)); }
  };

  function stop() {
    if (unsub) { unsub(); unsub = null; }
    SY.user = null; uid = null; col = null; reconciled = false; pushed = {}; base = {};
    setStatus('apagada');
  }

  function start(u) {
    if (uid === u.uid && unsub) return;
    if (unsub) unsub();
    uid = u.uid; SY.user = { email: u.email || '', name: u.displayName || '' };
    col = fs.collection('users').doc(uid).collection('docs');
    base = loadBase(); reconciled = false; pushed = {};
    setStatus('conectando');
    unsub = col.onSnapshot({ includeMetadataChanges: true }, (snap) => {
      if (!reconciled) {
        // Primera vez en este dispositivo: esperar la respuesta del servidor (no sólo la caché).
        if (snap.metadata.fromCache && !Object.keys(base).length) { setStatus(navigator.onLine ? 'conectando' : 'sin conexión'); return; }
        const remote = {}; snap.forEach((d) => { remote[d.id] = d.data(); });
        const local = SM.toDocs(APP.s);
        const r = SM.reconcile(local, remote, base);
        base = r.base; reconciled = true;
        if (Object.keys(r.toLocal).length) applyLocal(r.toLocal);
        pushed = SM.toDocs(APP.s);
        write(r.toPush, r.toDelete);
        saveBase();
      } else {
        const ops = {};
        snap.docChanges().forEach((ch) => {
          const d = ch.doc; if (d.metadata.hasPendingWrites) return;
          const data = d.data();
          if (ch.type === 'removed') { if (pushed[d.id]) { ops[d.id] = null; delete pushed[d.id]; } delete base[d.id]; return; }
          if (data.dev === device) { if (pushed[d.id] && pushed[d.id].v === data.v) base[d.id] = SM.hash(data.v); return; } // eco de lo que subió este dispositivo
          if (!pushed[d.id] || pushed[d.id].v !== data.v) { ops[d.id] = data; pushed[d.id] = { k: data.k, id: data.id, o: data.o, v: data.v }; }
          base[d.id] = SM.hash(data.v);
        });
        if (Object.keys(ops).length) applyLocal(ops);
        saveBase();
      }
      setStatus(snap.metadata.hasPendingWrites ? 'sincronizando' : snap.metadata.fromCache ? 'sin conexión' : 'sincronizada');
    }, (e) => setStatus('error', errText(e)));
  }

  function applyLocal(ops) {
    if (SM.apply(APP.s, ops)) {
      DB.store.migrate(APP.s);
      DB.store.save(APP.s);
      try { APP.applyTheme(); } catch (e) {}
      ui();
    }
  }

  function write(putIds, delIds) {
    if (!col || (!putIds.length && !delIds.length)) return;
    const all = SM.toDocs(APP.s);
    const ops = [];
    let tooBig = 0;
    for (const id of putIds) {
      const d = all[id]; if (!d) continue;
      if (d.v.length > SM.MAX_BYTES) { tooBig++; continue; }
      ops.push(['set', id, { k: d.k, id: d.id, o: d.o, v: d.v, dev: device, at: firebase.firestore.FieldValue.serverTimestamp() }]);
      base[id] = SM.hash(d.v);
    }
    for (const id of delIds) { ops.push(['del', id]); delete base[id]; }
    for (let i = 0; i < ops.length; i += 450) {
      const b = fs.batch();
      ops.slice(i, i + 450).forEach(([op, id, data]) => (op === 'set' ? b.set(col.doc(id), data) : b.delete(col.doc(id))));
      b.commit().catch((e) => setStatus('error', errText(e)));
    }
    saveBase();
    if (tooBig) setStatus('error', tooBig + ' registro(s) con demasiadas fotos no se pudieron subir a la nube. Quita o reduce fotos en ellos.');
  }

  /** Llamado tras cada cambio local (APP.commit). */
  SY.push = () => {
    if (!col || !reconciled) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      const next = SM.toDocs(APP.s);
      const d = SM.diff(pushed, next);
      pushed = next;
      if (d.put.length || d.del.length) { setStatus('sincronizando'); write(d.put, d.del); }
    }, 500);
  };

  SY.signInGoogle = async () => {
    if (!auth) return;
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    try { setStatus('conectando'); await auth.signInWithPopup(p); }
    catch (e) {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { try { await auth.signInWithRedirect(p); return; } catch (e2) { e = e2; } }
      setStatus(SY.user ? SY.status : 'apagada', errText(e)); throw e;
    }
  };
  SY.signInEmail = async (email, pass, create) => {
    if (!auth) return;
    try { setStatus('conectando'); if (create) await auth.createUserWithEmailAndPassword(email.trim(), pass); else await auth.signInWithEmailAndPassword(email.trim(), pass); }
    catch (e) { setStatus('apagada', errText(e)); throw e; }
  };
  SY.resetPassword = async (email) => { if (!auth) return; try { await auth.sendPasswordResetEmail(email.trim()); return true; } catch (e) { SY.error = errText(e); ui(); return false; } };
  SY.signOut = async () => {
    if (!auth) return;
    try { localStorage.removeItem(baseKey()); } catch (e) {}
    await auth.signOut();
  };
})();
