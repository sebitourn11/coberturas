// App de Coberturas ACTION S.A.S. — vendedores, supervisores y administración.
import { firebaseConfig, ADMIN_EMAIL, VERSION_APP } from './config.js';

/* ============================ utilidades ============================ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtN = n => (Number(n) || 0).toLocaleString('es-AR');
const fmtP = n => '$' + fmtN(n);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = [['Lun', 'Lunes'], ['Mar', 'Martes'], ['Mié', 'Miércoles'], ['Jue', 'Jueves'], ['Vie', 'Viernes'], ['Sáb', 'Sábado'], ['Dom', 'Domingo']];
const BORRAR = { __borrar: 1 }, AHORA = { __ahora: 1 };
const ADMIN = String(ADMIN_EMAIL || '').trim().toLowerCase();
function hoyISO() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function diaHoy() { return (new Date().getDay() + 6) % 7; }
function diasEntre(a, b) { const x = Date.parse(String(a).slice(0, 10)), y = Date.parse(String(b).slice(0, 10)); return (isFinite(x) && isFinite(y)) ? Math.round((y - x) / 86400000) : 0; }
function fDM(iso) { if (!iso) return ''; const p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1]; }
function fDMA(iso) { if (!iso) return ''; const p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function fHora(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); }
function mesNombre(mes) { if (!mes) return ''; const [y, m] = String(mes).split('-'); return (MESES[+m - 1] || '') + ' ' + y; }
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const titulo = s => String(s || '').toLowerCase().replace(/(^|[\s.(-])(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/\((va|sm|zn)\)/gi, m => m.toUpperCase());
function nombreSuc(id, d) { const s = String(id || ''); if (s.startsWith('zn_') || (d && d.zona)) return 'Zona Nueva'; if (s.includes('villa_angela')) return 'Villa Ángela'; if (s.startsWith('1_')) return 'San Martín'; return d ? titulo(d.corto || d.nombre) : s; }
function nombreZona(id, lista) { const s = String(id || ''); if (lista && lista.length > 1 && lista.some(x => String(x).startsWith('zn_'))) { if (s.startsWith('zn_')) return 'Zona nueva'; if (s.includes('villa_angela')) return 'Zona vieja'; } return nombreSuc(id); }
// dibujito para cada indicador (ayuda a reconocerlos de un vistazo)
function iconoInd(n) {
  const s = norm(n);
  const t = [[/pan dulce/, '🍞'], [/snack/, '🥨'], [/alfajor/, '🍪'], [/mani/, '🥜'], [/vino/, '🍷'], [/^cvz|cerve/, '🍺'], [/fernet/, '🥃'],
    [/monster|energ/, '⚡'], [/power/, '💪'], [/cep|ades|jugo/, '🧃'], [/benedictino|^aq\b|aquarius|agua/, '💧'], [/mini latas|lata/, '🥫'],
    [/sprite/, '🍋'], [/fanta|crus|vpb/, '🍊'], [/coca/, '🥤']];
  for (const [re, ic] of t) if (re.test(s)) return ic;
  return '🛒';
}
function nombrePila(n) { const t = titulo(n).replace(/\(.*?\)/g, '').trim().split(/\s+/); return t.length > 1 ? t[1] : t[0] || ''; }
const pl = (n, uno, varios) => fmtN(n) + ' ' + (n === 1 ? uno : varios);
const ROLES = { admin: 'Administración', supervisor: 'Supervisor', vendedor: 'Vendedor' };
function msgErr(e) {
  const c = (e && (e.code || e.message)) || String(e);
  const m = {
    'auth/invalid-credential': 'Mail o clave incorrectos.', 'auth/wrong-password': 'Mail o clave incorrectos.',
    'auth/user-not-found': 'Mail o clave incorrectos.', 'auth/invalid-email': 'El mail no es válido.',
    'auth/too-many-requests': 'Demasiados intentos. Esperá unos minutos o pedí cambiar la clave.',
    'auth/network-request-failed': 'No hay conexión. Revisá los datos o el wifi del celular.',
    'auth/email-already-in-use': 'Ese mail ya tiene una cuenta.', 'auth/weak-password': 'La clave tiene que tener al menos 6 caracteres.',
    'auth/missing-password': 'Falta la clave.', 'auth/missing-email': 'Falta el mail.',
    'permission-denied': 'No tenés permiso para esto. Avisale al administrador.',
    'unavailable': 'Sin conexión con el servidor. Se reintenta solo cuando vuelva la señal.'
  };
  return m[c] || ('Error: ' + c);
}

/* ============================ conexión (Firebase) ============================ */
let api = null;
async function apiFirebase() {
  const FB = await import('./fb.js');
  const app = FB.initializeApp(firebaseConfig);
  const auth = FB.getAuth(app); auth.languageCode = 'es';
  let db;
  try { db = FB.initializeFirestore(app, { localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) }); }
  catch (e) { db = FB.initializeFirestore(app, { localCache: FB.memoryLocalCache() }); }
  let auth2 = null;
  const ref = p => FB.doc(db, ...p.split('/'));
  const conv = v => {
    if (v === BORRAR) return FB.deleteField();
    if (v === AHORA) return FB.serverTimestamp();
    if (v && typeof v === 'object' && !Array.isArray(v)) { const o = {}; for (const k in v) o[k] = conv(v[k]); return o; }
    if (Array.isArray(v)) return v.map(conv);
    return v;
  };
  return {
    tipo: 'firebase',
    onAuth: cb => FB.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: (u.email || '').toLowerCase() } : null)),
    login: (e, p) => FB.signInWithEmailAndPassword(auth, e, p),
    registrar: (e, p) => FB.createUserWithEmailAndPassword(auth, e, p),
    salir: () => FB.signOut(auth),
    resetClave: e => FB.sendPasswordResetEmail(auth, e),
    async crearCuenta(e, p) {   // crea la cuenta de otra persona sin cerrar la sesión del administrador
      if (!auth2) { const app2 = FB.initializeApp(firebaseConfig, 'altas'); auth2 = FB.initializeAuth(app2, { persistence: FB.inMemoryPersistence }); auth2.languageCode = 'es'; }
      const cr = await FB.createUserWithEmailAndPassword(auth2, e, p); const uid = cr.user.uid; await FB.signOut(auth2); return uid;
    },
    escuchar(path, cb, err) {
      return FB.onSnapshot(ref(path), { includeMetadataChanges: true },
        s => cb(s.exists() ? s.data() : null, { pend: s.metadata.hasPendingWrites, cache: s.metadata.fromCache }), e => err && err(e));
    },
    escucharCol(path, cb, err) {
      return FB.onSnapshot(FB.collection(db, ...path.split('/')), s => cb(s.docs.map(d => ({ id: d.id, data: d.data() }))), e => err && err(e));
    },
    async leer(path) { const s = await FB.getDoc(ref(path)); return s.exists() ? s.data() : null; },
    guardar: (path, data, merge) => FB.setDoc(ref(path), conv(data), merge ? { merge: true } : {}),
    borrar: path => FB.deleteDoc(ref(path)),
    async lote(ops) {
      for (let i = 0; i < ops.length; i += 400) {
        const b = FB.writeBatch(db);
        ops.slice(i, i + 400).forEach(o => { if (o.del) b.delete(ref(o.path)); else b.set(ref(o.path), conv(o.data), o.merge ? { merge: true } : {}); });
        await b.commit();
      }
    }
  };
}

/* ============================ estado ============================ */
const S = {
  user: undefined, docs: {}, meta: {}, errs: {}, base: null, pila: [], verComo: null,
  ui: { login: { email: '', clave: '', nombre: '', clave2: '', modo: 'entrar' }, q: '', filtro: 'todos', filtroInd: null, dia: null, abierto: null },
  online: navigator.onLine, instalar: null, solicitado: false
};
const subs = new Map();
function ver(path) {
  if (!subs.has(path)) {
    S.docs[path] = undefined;
    subs.set(path, api.escuchar(path,
      (d, m) => { S.docs[path] = d; S.meta[path] = m || {}; delete S.errs[path]; pintar(); },
      e => { S.errs[path] = (e && e.code) || String(e); S.docs[path] = null; pintar(); }));
  }
  return S.docs[path];
}
function verCol(path) {
  const k = 'col:' + path;
  if (!subs.has(k)) {
    S.docs[k] = undefined;
    subs.set(k, api.escucharCol(path, l => { S.docs[k] = l; delete S.errs[k]; pintar(); },
      e => { S.errs[k] = (e && e.code) || String(e); S.docs[k] = []; pintar(); }));
  }
  return S.docs[k];
}
function reiniciarUI() { Object.assign(S.ui, { q: '', filtro: 'todos', filtroInd: null, dia: null, abierto: null, indSuc: null, marcasAb: null, pub: null, pos: null, ficha: null, hist: null, cmp: null }); }
function reintentarErrores() {
  const ks = Object.keys(S.errs); if (!ks.length) return;
  ks.forEach(k => { const u = subs.get(k); if (u) { try { u(); } catch (_) { } subs.delete(k); } delete S.errs[k]; delete S.docs[k]; });
  pintar();
}
function soltarTodo() { subs.forEach(u => { try { u(); } catch (_) { } }); subs.clear(); S.docs = {}; S.meta = {}; S.errs = {}; }

/* ============================ dibujo ============================ */
let pend = false;
function pintar() { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; pintarYa(); }); }
function pintarYa() {
  const a = document.activeElement; let foco = null;
  if (a && a.id && $('#app').contains(a)) foco = { id: a.id, s: a.selectionStart, e: a.selectionEnd };
  let html;
  try { html = vista(); } catch (e) { console.error(e); html = `<div class="acceso"><h1>Uy, algo falló</h1><p class="muted">${esc(e.message)}</p><button class="btn" data-a="recargar">Volver a abrir</button></div>`; }
  const col0 = $('#app .cols'), xCols = col0 ? [col0.dataset.k, col0.scrollLeft] : null;
  $('#app').innerHTML = html;
  const cols = $('#app .cols'); if (cols) cols.scrollLeft = xCols && xCols[0] === cols.dataset.k ? xCols[1] : cols.scrollWidth;
  if (foco) { const n = document.getElementById(foco.id); if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(foco.s, foco.e); } catch (_) { } } }
}
let hoja = null;
let ignorarPop = false;
function abrirHoja(fn) { if (!hoja) history.pushState({ hoja: 1 }, ''); hoja = fn; pintarHoja(); }
function pintarHoja() {
  const c = $('#capa'); if (!hoja) { c.innerHTML = ''; return; }
  c.innerHTML = `<div class="velo"><div class="hoja"><div class="asa"></div>${hoja()}</div></div>`;
}
function cerrarHoja(desdePop) {
  if (!hoja) return; hoja = null; S.form = null; pintarHoja();
  if (!desdePop && history.state && history.state.hoja) { ignorarPop = true; history.back(); }
}
let tTimer = null;
function toast(t) { const c = $('#toasts'); c.innerHTML = `<div class="toast">${esc(t)}</div>`; clearTimeout(tTimer); tTimer = setTimeout(() => c.innerHTML = '', 3200); }
const cargando = (t = 'Cargando…') => `<div class="cargando"><div style="text-align:center"><div class="rueda"></div>${esc(t)}</div></div>`;
const vacio = (e, t, s = '') => `<div class="vacio"><div class="e">${e}</div><div><b>${esc(t)}</b></div>${s ? `<div class="small" style="margin-top:4px">${s}</div>` : ''}</div>`;
// Semáforo: verde si llegó, amarillo si está cerca (falta <= umbral), rojo si falta más.
function estadoFalta(falta, umbral) { return falta <= 0 ? 'ok' : (falta <= umbral ? 'cerca' : 'lejos'); }
function barra(cub, obj, conf = 0, umbral = 0) {
  const p = obj > 0 ? Math.min(100, cub / obj * 100) : (cub > 0 ? 100 : 0);
  const pc = obj > 0 ? Math.min(100 - p, conf / obj * 100) : 0;
  const st = obj > 0 ? estadoFalta(obj - cub, umbral) : 'lejos';
  return `<div class="bar"><i class="${st === 'ok' ? 'ok' : st === 'cerca' ? 'cerca' : ''}" style="width:${p.toFixed(1)}%"></i>${pc > 0 ? `<i class="cf" style="left:${p.toFixed(1)}%;width:${pc.toFixed(1)}%"></i>` : ''}</div>`;
}
function pillFalta(falta, umbral, txtOk = '🟢 cumplido') {
  const st = estadoFalta(falta, umbral);
  return st === 'ok' ? `<span class="pill ok">${txtOk}</span>` : `<span class="pill ${st === 'cerca' ? 'cerca' : 'mal'}">${st === 'cerca' ? '🟡' : '🔴'} faltan ${fmtN(falta)}</span>`;
}
const FALTA_VEND = 10;   // vendedor en amarillo: le faltan 10 clientes o menos
// sucursal o zona en amarillo: 10 por vendedor (San Martín 8 → 80, Villa Ángela 6 → 60, Zona Nueva 4 → 40)
function umbralSuc(D) { return FALTA_VEND * Math.max(1, ((D && D.vendedores) || []).length); }

function esAdmin() {
  if (!S.user) return false;
  if (ADMIN && S.user.email === ADMIN) return true;
  const p = S.docs['usuarios/' + S.user.uid];
  return !!(p && p.activo && p.rol === 'admin');
}
function vista() {
  if (S.user === undefined || !api) return cargando('Abriendo…');
  if (!S.user) { document.body.classList.add('sinnav'); return vistaAcceso(); }
  const perfil = ver('usuarios/' + S.user.uid);
  if (perfil === undefined && !(ADMIN && S.user.email === ADMIN)) return cargando();
  const admin = esAdmin();
  if (!admin && (!perfil || !perfil.activo)) { document.body.classList.add('sinnav'); return vistaPendiente(perfil); }
  const avance = ver('publico/avance');
  if (avance === undefined && !S.errs['publico/avance']) return cargando('Buscando el último avance…');

  // pantalla base según el rol (o "Ver como" del administrador)
  let claveBase, base;
  if (admin && S.verComo) { claveBase = 'vc:' + S.verComo.tipo + ':' + S.verComo.id; base = S.verComo.tipo === 'vend' ? { tipo: 'vend', id: S.verComo.id, modo: 'prueba', tab: 'dia' } : { tipo: 'suc', id: S.verComo.id, lista: S.verComo.lista, modo: 'prueba', tab: 'suc' }; }
  else if (admin) { claveBase = 'admin'; base = { tipo: 'admin', tab: 'sucs' }; }
  else if (perfil.rol === 'supervisor') { const l = perfil.sucursales || []; claveBase = 'sup:' + l.join(','); base = { tipo: 'suc', id: l[0], lista: l, modo: 'propio', tab: 'suc' }; }
  else { claveBase = 'vend:' + perfil.vendedor; base = { tipo: 'vend', id: perfil.vendedor, modo: 'propio', tab: 'dia' }; }
  if (!S.base || S.base.clave !== claveBase) { base.clave = claveBase; S.base = base; S.pila = []; }

  const sc = S.pila.length ? S.pila[S.pila.length - 1] : S.base;
  if (!admin && avance && !S.guiaVista) {
    S.guiaVista = true; let visto = false; try { visto = localStorage.getItem('cob_guia2_' + perfil.rol) === '1'; } catch (_) { }
    if (!visto) setTimeout(() => { if (!hoja) abrirHoja(() => hojaGuia(perfil.rol, S.base && S.base.lista && S.base.lista.length > 1)); }, 700);
  }
  let r;
  if (!avance) r = { titulo: 'Coberturas', sub: admin ? 'Administración' : (ROLES[perfil.rol] || ''), cuerpo: sinAvance(admin), nav: sc.tipo === 'admin' ? navAdmin() : null };
  else if (sc.tipo === 'vend') r = vistaVend(sc, avance);
  else if (sc.tipo === 'suc') r = vistaSuc(sc, avance);
  else r = vistaAdmin(sc, avance);
  if (!avance && sc.tipo === 'admin') r = vistaAdmin(sc, null);
  return marco(r, sc, avance, admin);
}
function sinAvance(admin) {
  return `<div class="card">${vacio('🗓️', 'Todavía no hay un avance publicado', admin ? 'Exportalo desde Control de Coberturas y subilo en la pestaña Publicar.' : 'Apenas administración lo publique, lo vas a ver acá.')}</div>`;
}
function marco(r, sc, avance, admin) {
  const nav = r.nav || null;
  document.body.classList.toggle('sinnav', !nav);
  const atras = S.pila.length > 0;
  let banda = '';
  if (admin && S.verComo) {
    banda = `<div class="banda prueba">👁 <span>Viendo como <b>${esc(S.verComo.nombre || '')}</b>${S.verComo.tipo === 'vend' ? ' · lo que marques queda como prueba' : ''}</span><button data-a="salirVerComo">Salir</button></div>`;
  }
  const mp = sc.tipo === 'vend' && avance ? marcasPath(sc, avance) : null;
  const pendientes = mp && S.meta[mp] && S.meta[mp].pend;
  const estado = !S.online ? `<span class="pto off"></span><span>Sin señal: lo que marques se guarda y se envía solo cuando vuelva.</span>`
    : (pendientes ? `<span class="pto off"></span><span>Enviando marcas…</span>`
      : `<span class="pto"></span><span>${sc.area === 'ven' && S.docs['publico/ventas'] ? (P => `Ventas de <b>${esc(P.periodo)}</b>${P.hasta ? ' · al ' + fDM(P.hasta) : ''}`)(S.docs['publico/ventas']) : sc.area === 'hist' ? 'Meses anteriores' : avance ? `Datos al <b>${fDM(avance.fecha)}</b> · ${esc(mesNombre(avance.mes))}` : 'Conectado'}</span>`);
  banda += `<div class="banda">${estado}${avance ? '<button class="bpdf" data-a="pdfMenu">📄 PDF</button>' : ''}</div>`;
  const tabs = nav ? `<nav class="nav">${nav.map(([id, ic, tx]) => `<button class="${sc.tab === id ? 'on' : ''}" data-a="tab" data-t="${id}"><span class="ic">${ic}</span>${tx}</button>`).join('')}</nav>` : '';
  return `<header class="top">${atras ? `<button class="ib" data-a="atras" aria-label="Volver">←</button>` : `<img class="tlogo" src="icons/logo-action-blanco.png" alt="ACTION SAS">`}
    <div class="tit"><h1>${esc(r.titulo)}</h1>${r.sub ? `<div class="sub">${esc(r.sub)}</div>` : ''}</div>
    <img class="tcoca" src="icons/logo-coca-blanco.png" alt="Coca-Cola">
    <button class="ib" data-a="menu" aria-label="Menú">☰</button></header>${banda}<main>${r.cuerpo}</main>${tabs}`;
}

/* ============================ acceso ============================ */
function vistaAcceso() {
  const L = S.ui.login, reg = L.modo === 'crear';
  return `<div class="acceso">
    <div class="marcas"><img class="m-action" src="icons/logo-action.png" alt="ACTION SAS"><img class="m-coca" src="icons/logo-coca.png" alt="Coca-Cola"></div>
    <h1>Coberturas</h1>
    <p class="muted" style="margin:0 0 18px">ACTION S.A.S. · ${reg ? 'Creá tu cuenta con tu mail.' : 'Entrá con el mail y la clave que te pasaron.'}</p>
    ${reg ? `<label class="lb" for="lnom">Nombre y apellido</label><input class="tx" id="lnom" data-in="login.nombre" value="${esc(L.nombre)}" autocomplete="name">` : ''}
    <label class="lb" for="lmail">Mail</label>
    <input class="tx" id="lmail" type="email" inputmode="email" autocomplete="username" data-in="login.email" value="${esc(L.email)}" placeholder="tu@mail.com">
    <label class="lb" for="lcla">Clave</label>
    <input class="tx" id="lcla" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" data-in="login.clave" value="${esc(L.clave)}">
    ${reg ? `<label class="lb" for="lcla2">Repetí la clave</label><input class="tx" id="lcla2" type="password" autocomplete="new-password" data-in="login.clave2" value="${esc(L.clave2)}">` : ''}
    ${L.err ? `<div class="err">${esc(L.err)}</div>` : ''}${L.ok ? `<div class="okm">${esc(L.ok)}</div>` : ''}
    <button class="btn blk" style="margin-top:18px" data-a="${reg ? 'crearCuenta' : 'entrar'}" ${L.busy ? 'disabled' : ''}>${L.busy ? 'Un momento…' : (reg ? 'Crear cuenta' : 'Entrar')}</button>
    <div class="row" style="margin-top:10px;justify-content:space-between">
      ${reg ? `<button class="lnk" data-a="modoLogin" data-m="entrar">Ya tengo cuenta</button>` : `<button class="lnk" data-a="olvide">¿Olvidaste tu clave?</button><button class="lnk" style="color:var(--gris)" data-a="modoLogin" data-m="crear">Crear cuenta</button>`}
    </div></div>`;
}
function vistaPendiente(perfil) {
  if (!perfil && !S.solicitado) {
    S.solicitado = true;
    let nom = ''; try { nom = localStorage.getItem('cob_nombre') || ''; } catch (_) { }
    api.guardar('solicitudes/' + S.user.uid, { email: S.user.email, nombre: nom, t: AHORA }, true).catch(() => { });
  }
  return `<div class="acceso"><div class="marcas"><img class="m-action" src="icons/logo-action.png" alt="ACTION SAS"><img class="m-coca" src="icons/logo-coca.png" alt="Coca-Cola"></div>
    <h1>${perfil && !perfil.activo ? 'Acceso pausado' : 'Falta que te habiliten'}</h1>
    <p class="muted">${perfil && !perfil.activo ? 'Administración pausó el acceso de esta cuenta.' : 'Tu cuenta <b>' + esc(S.user.email) + '</b> todavía no está habilitada. Ya le llegó el pedido a administración: apenas te habiliten, esta pantalla cambia sola.'}</p>
    <button class="btn sec blk" style="margin-top:16px" data-a="salir">Salir</button></div>`;
}

/* ============================ vendedor ============================ */
function marcasPath(sc, avance) { return (sc.modo === 'prueba' ? 'pruebas/' : 'marcas/') + avance.mes + '/v/' + sc.id; }
// arma el estado de cada cliente e indicador: ok (facturado), cf (a confirmar), nf (marcado y no figura), no (falta), dd (dado por cumplido)
function armar(V, M, fecha) {
  const inds = V.inds || [];
  const ventas = (M && M.ventas) || {}, visitas = (M && M.visitas) || {};
  const porInd = inds.map(() => ({ cf: 0, nf: 0 }));
  const cli = (V.clientes || []).map(c => {
    const t = ventas[c.c] || {};
    let faltan = 0, conf = 0, nofig = 0;
    const est = inds.map((ind, i) => {
      let e;
      if (c.m && c.m[i] === '1') e = 'ok';
      else if (t[ind.k]) e = diasEntre(t[ind.k], fecha) >= 2 ? 'nf' : 'cf';
      else e = 'no';
      if (e !== 'ok' && ind.dada && !ind.info) e = 'dd';
      if (!ind.info) {
        if (e === 'no' || e === 'nf') faltan++;
        if (e === 'cf') { conf++; porInd[i].cf++; }
        if (e === 'nf') { nofig++; porInd[i].nf++; }
      }
      return e;
    });
    return Object.assign({}, c, { est, faltan, conf, nofig, vis: visitas[c.c] || '', tics: t });
  });
  const porCod = new Map(cli.map(c => [c.c, c]));
  return { inds, cli, porCod, porInd, fecha };
}
function navVend(sc) {
  const l = sc.modo === 'lectura';
  if (sc.area === 'ven') return [['mv', '💵', l ? 'Sus ventas' : 'Mis ventas'], ['obj', '🎯', l ? 'Su objetivo' : 'Mi objetivo']];
  if (sc.area === 'hist') return null;
  return [['dia', '📅', 'Mi día'], ['cli', '👥', l ? 'Clientes' : 'Mis clientes'], ['av', '🏆', l ? 'Avance' : 'Mi avance']];
}
function vistaVend(sc, avance) {
  const r = sc.area === 'ven' || sc.area === 'hist' ? vistaVendVentas(sc, avance) : vistaVendCob(sc, avance);
  r.cuerpo = selector(sc) + (sc.area ? '' : avisoMes(avance)) + r.cuerpo; return r;
}
// a principio de mes las ventas ya son del mes nuevo y las coberturas todavía del anterior
function avisoMes(avance) {
  const P = ver('publico/ventas'); if (!P || !avance || P.mes <= avance.mes) return '';
  return `<div class="aviso inf">🗓️ Estas coberturas son del <b>cierre de ${esc(mesNombre(avance.mes))}</b>. Las de ${esc(mesNombre(P.mes))} aparecen con el primer avance del mes.</div>`;
}
function vistaVendVentas(sc, avance) {
  const V = ver('vendedores/' + sc.id), D = S.docs['ventas/' + sucDe(sc.id)], f = D && D.filas.find(x => x.vid === sc.id), n = (V && V.nombre) || (f && f.nombre);
  const r = { titulo: n ? titulo(n) : 'Vendedor', sub: nombreSuc(sucDe(sc.id)) + (sc.modo === 'lectura' ? ' · solo lectura' : ''), nav: navVend(sc) };
  r.cuerpo = sc.area === 'hist' ? historial('histVend/' + sc.id + '/m', false) : sc.tab === 'obj' ? vendFicha(sc) : vendVentas(sc, V, avance);
  return r;
}
function vistaVendCob(sc, avance) {
  const V = ver('vendedores/' + sc.id);
  const mp = marcasPath(sc, avance);
  const M = ver(mp);
  const tit = { titulo: V ? titulo(V.nombre) : 'Vendedor', sub: V ? nombreSuc(V.sucursal) : '' };
  const nav = navVend(sc);
  if (S.errs['vendedores/' + sc.id]) return Object.assign(tit, { cuerpo: `<div class="card">${vacio('🔒', 'No se pudo abrir la cartera', esc(msgErr({ code: S.errs['vendedores/' + sc.id] })))}</div>`, nav: null });
  if (V === undefined) return Object.assign(tit, { cuerpo: cargando('Cargando la cartera…'), nav });
  if (!V) return Object.assign(tit, { cuerpo: `<div class="card">${vacio('🔎', 'No está tu cartera en el último avance', 'Avisale a administración para que lo revise.')}</div>`, nav: null });
  if (M === undefined && !S.errs[mp]) return Object.assign(tit, { cuerpo: cargando(), nav });
  const X = armar(V, M || {}, avance.fecha);
  if (sc.modo === 'lectura') tit.sub = (tit.sub ? tit.sub + ' · ' : '') + 'solo lectura';
  let cuerpo = '';
  if (V.fecha && V.fecha !== avance.fecha) cuerpo += `<div class="aviso inf">Esta cartera es del avance al ${fDM(V.fecha)}.</div>`;
  if (sc.tab === 'av') cuerpo += totalVend(sc, V, avance) + vendAvance(sc, V, X);
  else if (sc.tab === 'cli') cuerpo += vendClientes(sc, V, X);
  else cuerpo += vendDia(sc, V, X);
  return Object.assign(tit, { cuerpo, nav });
}
function avisoInstalar() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let visto = false; try { visto = localStorage.getItem('cob_inst') === '1'; } catch (_) { }
  if (standalone || visto) return '';
  return `<div class="card row" style="background:var(--infobg)"><div style="font-size:26px">📲</div><div class="sp small"><b>Instalala en el celular</b><br>Así la abrís como una app, desde el inicio.</div>
    <button class="btn chico" data-a="instalar">Cómo</button><button class="lnk" style="color:var(--gris);padding:6px" data-a="noInstalar">✕</button></div>`;
}
function leyenda() {
  return `<div class="leyenda"><span class="pill mal">🛒 le falta</span><span class="pill cf">⏳ vendido, a confirmar</span><span class="pill ok">✅ ya lo tiene</span></div>`;
}
function vendDia(sc, V, X) {
  const grupos = V.grupos || [];
  const conRuta = grupos.filter(g => g.cod);
  if (!conRuta.length) return `<div class="card">${vacio('🗺️', 'Tu cartera no tiene rutas cargadas', 'Mirá todos tus clientes en la pestaña «Mis clientes».')}</div>`;
  const usados = new Set(); conRuta.forEach(g => (g.dias || []).forEach(d => usados.add(d)));
  let dia = S.ui.dia; if (dia == null || !usados.has(dia)) dia = usados.has(diaHoy()) ? diaHoy() : [...usados].sort()[0];
  const hoy = hoyISO(), esHoy = dia === diaHoy();
  const delDia = conRuta.filter(g => (g.dias || []).includes(dia));
  const codes = []; delDia.forEach(g => g.cli.forEach(c => codes.push(c)));
  const cl = codes.map(c => X.porCod.get(c)).filter(Boolean);
  const vis = cl.filter(c => c.vis === hoy).length, falt = cl.reduce((n, c) => n + c.faltan, 0), conf = cl.reduce((n, c) => n + c.conf, 0);
  let h = sc.modo === 'propio' ? avisoInstalar() : '';
  h += `<div class="chips">${[0, 1, 2, 3, 4, 5, 6].filter(d => usados.has(d)).map(d => `<button class="chip ${d === dia ? 'on' : ''}" data-a="dia" data-d="${d}">${d === diaHoy() ? '📅 Hoy · ' : ''}${DIAS[d][0]}</button>`).join('')}</div>`;
  h += `<div class="card"><div class="hoy-t">📅 ${DIAS[dia][1]}${esHoy ? ' · hoy' : ''}</div>
    <div class="small muted" style="margin:2px 0 10px">${delDia.map(g => '📍 Ruta ' + esc(g.cod) + (g.desc ? ' ' + esc(titulo(g.desc.replace(/^.*? - /, ''))) : '')).join(' · ')}</div>
    <div class="kpis">
      <div class="kpi"><div class="ico">🏪</div><div class="v num">${fmtN(cl.length)}</div><div class="l">clientes para visitar</div></div>
      <div class="kpi ${esHoy && vis === cl.length && cl.length ? 'ok' : ''}"><div class="ico">👣</div><div class="v num">${esHoy ? fmtN(vis) : '–'}</div><div class="l">ya visitados hoy</div></div>
      <div class="kpi"><div class="ico">🛒</div><div class="v num" style="color:var(--mal)">${fmtN(falt)}</div><div class="l">productos que les faltan</div></div>
      <div class="kpi"><div class="ico">⏳</div><div class="v num" style="color:var(--conf)">${fmtN(conf)}</div><div class="l">vendidos a confirmar</div></div></div>
    ${esHoy && cl.length ? `<div style="margin-top:12px">${barra(vis, cl.length, 0, 0)}</div><div class="small muted" style="margin-top:5px">Visitaste ${fmtN(vis)} de ${fmtN(cl.length)} clientes de hoy</div>` : ''}</div>`;
  h += `<div class="tip">👆 Tocá un cliente para ver qué le falta. Tocá el círculo <b>✓</b> cuando lo visitás.</div>`;
  h += filtros(false);
  h += leyenda();
  delDia.forEach(g => { h += bloqueRuta(sc, g, X); });
  return h;
}
function filtros(conBuscar) {
  const f = S.ui.filtro;
  let h = conBuscar ? `<div class="buscar"><span>🔎</span><input class="tx" id="q" type="search" placeholder="Buscar cliente por nombre o código" data-in="q" data-re value="${esc(S.ui.q)}"></div>` : '';
  h += `<div class="chips">${[['todos', 'Todos'], ['faltan', '🛒 Les falta algo'], ['novis', '👣 Sin visitar hoy']].map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-a="filtro" data-f="${k}">${t}</button>`).join('')}</div>`;
  return h;
}
function pasaFiltro(c, X, conInd) {
  const f = S.ui.filtro;
  if (f === 'faltan' && !c.faltan) return false;
  if (f === 'novis' && c.vis === hoyISO()) return false;
  if (conInd && S.ui.filtroInd != null) { const i = X.inds.findIndex(d => d.k === S.ui.filtroInd); if (i >= 0 && !(c.est[i] === 'no' || c.est[i] === 'nf')) return false; }
  const q = norm(S.ui.q).trim();
  if (q && !(norm(c.n).includes(q) || String(c.c).includes(q))) return false;
  return true;
}
function bloqueRuta(sc, g, X, conInd) {
  const cl = g.cli.map(c => X.porCod.get(c)).filter(c => c && pasaFiltro(c, X, conInd));
  const total = g.cli.length;
  const dias = (g.dias || []).map(d => DIAS[d] ? DIAS[d][0] : '').filter(Boolean).join(' · ');
  let h = `<div class="ruta"><div class="sp"><div class="t">📍 ${g.cod ? 'Ruta ' + esc(g.cod) : 'Sin ruta asignada'}${g.desc ? ' · ' + esc(titulo(g.desc.replace(/^.*? - /, ''))) : ''}</div>
    <div class="s">${dias ? '📅 ' + dias + ' · ' : ''}${fmtN(total)} clientes</div></div></div>`;
  if (!cl.length) return h + `<div class="small muted" style="margin:0 4px 10px">Ningún cliente con este filtro.</div>`;
  cl.forEach(c => { h += tarjeta(sc, c, X); });
  return h;
}
function tarjeta(sc, c, X) {
  const key = sc.id + '|' + c.c, ab = S.ui.abierto === key, ed = sc.modo !== 'lectura', hoy = hoyISO();
  const visHoy = c.vis === hoy;
  const sub = ['Cód. ' + esc(c.c)];
  if (c.t) sub.push(c.t === 'oro' ? '🥇 Oro' : (c.t === 'plata' ? '🥈 Plata' : esc(c.t)));
  if (c.vis && !visHoy) sub.push('👣 visitado el ' + fDM(c.vis));
  if (visHoy && !ed) sub.push('👣 visitado hoy');
  const pills = (c.faltan ? `<span class="pill mal">🛒 le faltan ${c.faltan}</span>` : `<span class="pill ok">⭐ tiene todo</span>`) + (c.conf ? `<span class="pill cf">⏳ ${c.conf} a confirmar</span>` : '');
  let h = `<div class="cli ${ab ? 'ab' : ''}" id="c-${esc(c.c)}"><div class="cab" data-a="abrir" data-k="${esc(key)}">
    ${ed ? `<button class="vis ${visHoy ? 'si' : ''}" data-a="visita" data-c="${esc(c.c)}" aria-label="Marcar visitado"><span class="vck">✓</span><span class="vtx">${visHoy ? 'visité' : 'visita'}</span></button>` : `<span class="vis ${visHoy ? 'si' : ''}"><span class="vck">✓</span></span>`}
    <div class="nm"><b>${esc(titulo(c.n))}</b><span>${sub.join(' · ')}</span></div>
    <div class="pl">${pills}</div><span class="chev">${ab ? '▾' : '›'}</span></div>`;
  if (ab) {
    h += `<div class="det">`;
    if (ed) h += `<button class="btn blk chico ${visHoy ? 'okb' : 'sec'}" style="margin:6px 0 4px" data-a="visita" data-c="${esc(c.c)}">${visHoy ? '✓ Lo visité hoy · tocá para quitar' : '👣 Marcar que lo visité hoy'}</button>`;
    const falta = [], conf = [], ok = [], inf = [];
    X.inds.forEach((ind, i) => {
      const e = c.est[i];
      if (ind.info) { inf.push(`<span class="pill ${e === 'ok' ? 'inf' : 'gr'}">${iconoInd(ind.n)} ${e === 'ok' ? '✓ ' : ''}${esc(ind.n)}</span>`); return; }
      if (e === 'ok') { ok.push(`<span class="pill ok">${iconoInd(ind.n)} ${esc(ind.n)}</span>`); return; }
      if (e === 'dd') { ok.push(`<span class="pill gr" title="${esc(ind.dada)}">${iconoInd(ind.n)} ${esc(ind.n)} · dado por cumplido</span>`); return; }
      const p = c.p && c.p[ind.k];
      const det = p ? `Tiene ${esc(p.tiene)} · le falta ${esc(p.falta)}` : '';
      if (e === 'cf') {
        conf.push(`<div class="it"><span class="ico">${iconoInd(ind.n)}</span><div class="q"><b>${esc(ind.n)}</b><span>Lo marcaste ${c.tics[ind.k] === hoy ? 'hoy' : 'el ' + fDM(c.tics[ind.k])}. Se confirma cuando aparezca en la venta.</span></div>${ed ? `<button class="tic cf" data-a="tic" data-c="${esc(c.c)}" data-i="${esc(ind.k)}">↩️ Deshacer</button>` : `<span class="pill cf">⏳ a confirmar</span>`}</div>`);
      } else if (e === 'nf') {
        falta.push(`<div class="it"><span class="ico">${iconoInd(ind.n)}</span><div class="q"><b>${esc(ind.n)}</b><span>${det ? det + ' · ' : ''}⚠️ Lo marcaste el ${fDM(c.tics[ind.k])} pero no figura en la venta al ${fDM(X.fecha)}</span></div>${ed ? `<button class="tic mal" data-a="tic" data-c="${esc(c.c)}" data-i="${esc(ind.k)}">Quitar</button>` : `<span class="pill mal">no figura</span>`}</div>`);
      } else {
        falta.push(`<div class="it"><span class="ico">${iconoInd(ind.n)}</span><div class="q"><b>${esc(ind.n)}</b>${det ? `<span>${det}</span>` : ''}</div>${ed ? `<button class="tic" data-a="tic" data-c="${esc(c.c)}" data-i="${esc(ind.k)}">✅ Lo vendí</button>` : `<span class="pill mal">falta</span>`}</div>`);
      }
    });
    if (falta.length) h += `<div class="sec-t">🛒 Le falta vender (${falta.length})</div>${falta.join('')}`;
    if (conf.length) h += `<div class="sec-t">⏳ Vendido, a confirmar (${conf.length})</div>${conf.join('')}`;
    if (!falta.length && !conf.length) h += `<div class="fiesta">🎉 ¡Este cliente ya tiene todos los indicadores!</div>`;
    if (ok.length) h += `<div class="sec-t">✅ Ya lo tiene (${ok.length})</div><div class="ya">${ok.join('')}</div>`;
    if (inf.length) h += `<div class="sec-t">ℹ️ Informativos (no suman)</div><div class="ya">${inf.join('')}</div>`;
    h += `</div>`;
  }
  return h + `</div>`;
}
function vendClientes(sc, V, X) {
  let h = filtros(true);
  if (S.ui.filtroInd != null) {
    const ind = X.inds.find(d => d.k === S.ui.filtroInd);
    if (ind) h += `<div class="aviso inf row"><span class="sp">${iconoInd(ind.n)} Clientes que todavía <b>no tienen ${esc(ind.n)}</b></span><button class="btn chico sec" data-a="sinFiltroInd">Ver todos</button></div>`;
  }
  h += leyenda();
  const n = X.cli.filter(c => pasaFiltro(c, X, true)).length;
  h += `<div class="small muted" style="margin:0 4px 4px">${fmtN(n)} de ${fmtN(X.cli.length)} clientes</div>`;
  (V.grupos || []).forEach(g => {
    const algun = g.cli.some(cc => { const c = X.porCod.get(cc); return c && pasaFiltro(c, X, true); });
    if (algun) h += bloqueRuta(sc, g, X, true);
  });
  if (!n) h += `<div class="card">${vacio('🔎', 'No hay clientes con ese filtro')}</div>`;
  return h;
}
function vendAvance(sc, V, X) {
  const yo = sc.modo !== 'lectura';
  const real = X.inds.map((d, i) => Object.assign({ i }, d, X.porInd[i])).filter(d => !d.info);
  const met = d => (d.obj > 0 && d.cub >= d.obj) || !!d.dada;
  const conConf = real.filter(d => d.obj > 0 && !met(d) && d.cub + d.cf >= d.obj).length;
  const totConf = real.reduce((n, d) => n + d.cf, 0);
  const maxPremio = real.reduce((n, d) => n + (Number(d.premio) || 0), 0);
  let h = `<div class="card premio"><div class="row"><div class="big">🏆</div><div class="sp">
      <div class="small muted">${yo ? 'Por coberturas vas ganando' : 'Por coberturas va ganando'}</div>
      <div class="pm num">${fmtP(V.premio)}</div>
      ${maxPremio ? `<div class="small muted">Si cumple${yo ? 's' : ''} todos: ${fmtP(maxPremio)}</div>` : ''}</div></div>
    <div style="margin-top:12px">${barra(V.cumplidos, V.totalInd, 0, 0)}</div>
    <div class="cumpl"><b class="num">✅ ${V.cumplidos} de ${V.totalInd}</b> indicadores cumplidos</div><div class="small muted">🏪 ${fmtN(V.padron)} clientes en ${yo ? 'tu' : 'su'} cartera</div>
    ${totConf ? `<div class="aviso az" style="margin:12px 0 0">⏳ ${yo ? 'Tenés' : 'Tiene'} <b>${pl(totConf, 'venta marcada', 'ventas marcadas')}</b> a confirmar${conConf ? `. Si se confirma${totConf > 1 ? 'n' : ''}, ${yo ? 'cumplirías' : 'cumpliría'} <b>${pl(conConf, 'indicador', 'indicadores')}</b> más` : ''}.</div>` : ''}</div>`;
  h += `<div class="leyenda"><span class="pill ok">🟢 cumplido</span><span class="pill cerca">🟡 faltan ${FALTA_VEND} o menos</span><span class="pill mal">🔴 faltan más de ${FALTA_VEND}</span></div>`;
  const pend = real.filter(d => !met(d)).sort((a, b) => (a.obj - a.cub) - (b.obj - b.cub));
  const ok = real.filter(met);
  const fila = d => {
    const falta = met(d) ? 0 : Math.max(0, d.obj - d.cub);
    return `<div class="ind tap" data-a="verInd" data-i="${esc(d.k)}"><div class="row"><span class="ico">${iconoInd(d.n)}</span><div class="n sp">${esc(d.n)}</div>${pillFalta(falta, FALTA_VEND)}</div>
      ${barra(d.cub, d.obj, d.cf, FALTA_VEND)}
      <div class="d"><span class="num">${yo ? 'Tenés' : 'Tiene'} ${fmtN(d.cub)} de ${fmtN(d.obj)} clientes</span>${d.cf ? `<span class="pill cf">⏳ +${d.cf} a confirmar</span>` : ''}${d.nf ? `<span class="pill mal">⚠️ ${pl(d.nf, 'no figura', 'no figuran')}</span>` : ''}<span class="sp"></span><span>💰 ${fmtP(d.premio)}</span></div>
      ${d.dada ? `<div class="d">✓ Dado por cumplido: ${esc(d.dada)}</div>` : (!met(d) ? `<div class="d" style="color:var(--rojo);font-weight:600">👉 Ver a quién le falta</div>` : '')}</div>`;
  };
  if (pend.length) h += `<h3>🎯 ${yo ? 'Te falta' : 'Le falta'} cumplir (${pend.length})</h3><div class="card pl">${pend.map(fila).join('')}</div>`;
  if (ok.length) h += `<h3>✅ ${yo ? 'Ya cumpliste' : 'Ya cumplió'} (${ok.length})</h3><div class="card pl">${ok.map(fila).join('')}</div>`;
  const inf = X.inds.filter(d => d.info);
  if (inf.length) h += `<h3>ℹ️ Informativos (no suman)</h3><div class="card pl">${inf.map(d => `<div class="ind"><div class="row"><span class="ico">${iconoInd(d.n)}</span><div class="n sp">${esc(d.n)}</div><span class="num">${fmtN(d.cub)} clientes</span></div></div>`).join('')}</div>`;
  return h;
}

/* ============================ supervisor / sucursal ============================ */
function vistaSuc(sc, avance) {
  const D = sc.id ? ver('sucursales/' + sc.id) : null;
  const r = { titulo: nombreSuc(sc.id, D), sub: sc.modo === 'prueba' ? 'Vista de supervisor' : (sc.modo === 'admin' ? 'Sucursal' : 'Supervisor') };
  const nav = sc.area === 'hist' ? null : sc.area === 'ven' ? [['sv', '💵', 'Ventas'], ['sf', '🎯', 'Objetivos'], ['st', '💰', 'Totales']] : [['suc', '🏢', sc.lista && sc.lista.length > 1 ? 'Zona' : 'Sucursal'], ['vends', '👥', 'Vendedores'], ['marcas', '⏳', 'A confirmar']];
  if (!sc.id) return Object.assign(r, { cuerpo: `<div class="card">${vacio('🏢', 'No tenés sucursales asignadas', 'Avisale a administración.')}</div>`, nav: null });
  let h = selector(sc);
  if (sc.lista && sc.lista.length > 1) {
    let tot = 0, todas = true; const ven = sc.area === 'ven', his = sc.area === 'hist';
    h += `<div class="zonas">${sc.lista.map(id => {
      let t = '';
      if (!his) {
        const d = ver((ven ? 'ventas/' : 'sucursales/') + id), u = ven ? ver('ventasSup/' + id) : d;
        if (d && u) { const c = Number(ven ? u.total : u.premioSup) || 0; tot += c; t = ven ? `📈 ${d.objetivo > 0 ? pctV(d.avance) : 'sin objetivo'} · 💰 ${plata(c)}` : `✅ ${d.cumplidos}/${d.totalInd} · 💰 ${fmtP(c)}`; } else { todas = false; t = '…'; }
      }
      return `<button class="zona ${id === sc.id ? 'on' : ''}" data-a="cambiarSuc" data-s="${esc(id)}"><span class="zt">${String(id).startsWith('zn_') ? '🆕' : '🏠'} ${esc(nombreZona(id, sc.lista))}</span>${t ? `<span class="zs">${t}</span>` : ''}</button>`;
    }).join('')}</div>`;
    if (todas && !his) h += `<div class="small" style="margin:-4px 4px 12px">💰 Por ${ven ? 'ventas' : 'coberturas'}, entre las ${sc.lista.length} zonas ${sc.modo === 'propio' ? 'vas cobrando' : 'va cobrando'} <b>${plata(tot)}</b>. Tocá una zona para ver su información.</div>`;
  }
  if (sc.area === 'hist') return Object.assign(r, { cuerpo: h + historial('histSuc/' + sc.id + '/m', true), nav });
  if (sc.area === 'ven') return Object.assign(r, { cuerpo: h + (sc.tab === 'sf' ? sucFichas(sc) : sc.tab === 'st' ? sucTotales(sc, avance) : sucVentas(sc, avance)), nav });
  h += avisoMes(avance);
  if (S.errs['sucursales/' + sc.id]) return Object.assign(r, { cuerpo: h + `<div class="card">${vacio('🔒', 'No se pudo abrir la sucursal', esc(msgErr({ code: S.errs['sucursales/' + sc.id] })))}</div>`, nav: null });
  if (D === undefined) return Object.assign(r, { cuerpo: h + cargando(), nav });
  if (!D) return Object.assign(r, { cuerpo: h + `<div class="card">${vacio('🔎', 'Esta sucursal no está en el último avance')}</div>`, nav });
  if (sc.tab === 'vends') h += sucVendedores(sc, D, avance);
  else if (sc.tab === 'marcas') h += panelMarcas(D.vendedores.map(v => ({ id: v.id, nombre: v.nombre })), avance);
  else h += totalSup(sc, avance) + sucResumen(sc, D);
  return Object.assign(r, { cuerpo: h, nav });
}
function sucResumen(sc, D) {
  const um = umbralSuc(D);
  let h = `<div class="card premio"><div class="row"><div class="big">💰</div><div class="sp">
      <div class="small muted">${sc.modo === 'propio' ? 'Por coberturas vas cobrando' : 'El supervisor cobra por coberturas'}${sc.lista && sc.lista.length > 1 ? ' en esta zona' : ''}</div>
      <div class="pm num">${fmtP(D.premioSup)}</div></div></div>
    <div style="margin-top:12px">${barra(D.cumplidos, D.totalInd, 0, 0)}</div>
    <div class="cumpl"><b class="num">✅ ${D.cumplidos} de ${D.totalInd}</b> indicadores cumplidos</div><div class="small muted">🏪 ${fmtN(D.padron)} clientes · 👥 ${D.vendedores.length} vendedores</div></div>`;
  h += `<div class="leyenda"><span class="pill ok">🟢 cumplido</span><span class="pill cerca">🟡 faltan ${um} o menos</span><span class="pill mal">🔴 faltan más de ${um}</span></div>`;
  const real = (D.inds || []).filter(d => !d.info);
  const met = d => (d.obj > 0 && d.cub >= d.obj) || !!d.dada;
  const pend = real.filter(d => !met(d)).sort((a, b) => (a.obj - a.cub) - (b.obj - b.cub));
  const ok = real.filter(met);
  const fila = d => {
    const ab = S.ui.indSuc === d.k, falta = met(d) ? 0 : Math.max(0, d.obj - d.cub);
    let x = `<div class="ind tap" data-a="indSuc" data-i="${esc(d.k)}"><div class="row"><span class="ico">${iconoInd(d.n)}</span><div class="n sp">${esc(d.n)}</div>${pillFalta(falta, um)}<span class="chev">${ab ? '▾' : '›'}</span></div>
      ${barra(d.cub, d.obj, 0, um)}<div class="d"><span class="num">${fmtN(d.cub)} de ${fmtN(d.obj)} clientes</span>${d.pct ? `<span>(${d.pct}% del padrón)</span>` : ''}<span class="sp"></span><span>💰 ${fmtP(d.premio)}</span></div>
      ${d.dada ? `<div class="d">✓ Dado por cumplido: ${esc(d.dada)}</div>` : ''}`;
    if (ab) {
      x += `<table class="tb vt" style="margin-top:8px"><tr><th>Vendedor</th><th class="r">Tiene</th><th class="r">Objetivo</th><th class="r">Falta</th></tr>` +
        D.vendedores.map(v => {
          const vi = (v.inds || []).find(q => q.k === d.k) || {}; const obj = Number(vi.obj) || 0, cub = Number(vi.cub) || 0;
          const fv = Math.max(0, obj - cub), st = obj > 0 ? estadoFalta(fv, FALTA_VEND) : 'ok';
          const celda = st === 'ok' ? `<span class="fv ok">✓</span>` : `<span class="fv ${st === 'cerca' ? 'cerca' : 'mal'}">${fmtN(fv)}</span>`;
          return `<tr><td>${esc(titulo(v.nombre))}</td><td class="r num">${fmtN(cub)}</td><td class="r num">${fmtN(obj)}</td><td class="r num">${celda}</td></tr>`;
        }).join('') + `</table><div class="small muted" style="margin-top:6px">Falta de cada vendedor: <b style="color:var(--ok)">✓</b> cumplido · <b style="color:var(--cerca)">amarillo</b> ${FALTA_VEND} o menos · <b style="color:var(--mal)">rojo</b> más de ${FALTA_VEND}</div>`;
    }
    return x + `</div>`;
  };
  if (pend.length) h += `<h3>🎯 Por cumplir (${pend.length})</h3><div class="card pl">${pend.map(fila).join('')}</div>`;
  if (ok.length) h += `<h3>✅ Cumplidos (${ok.length})</h3><div class="card pl">${ok.map(fila).join('')}</div>`;
  h += `<p class="small muted" style="margin:6px 4px 16px">👆 Tocá un indicador para ver cuánto tiene y cuánto le falta a cada vendedor.</p>`;
  return h;
}
function sucVendedores(sc, D, avance) {
  const hoy = hoyISO();
  const l = D.vendedores.slice().sort((a, b) => b.cumplidos - a.cumplidos || b.premio - a.premio);
  let h = `<div class="tip">👆 Tocá un vendedor para ver sus clientes y su avance.</div>`;
  l.forEach(v => {
    const M = ver('marcas/' + avance.mes + '/v/' + v.id) || {};
    const vis = Object.values(M.visitas || {}).filter(d => d === hoy).length;
    let conf = 0; Object.values(M.ventas || {}).forEach(o => conf += Object.keys(o || {}).length);
    h += `<div class="card" data-a="abrirVend" data-v="${esc(v.id)}" style="cursor:pointer"><div class="row"><div class="sp"><b>🧑‍💼 ${esc(titulo(v.nombre))}</b>
      <div class="small muted">🏪 ${fmtN(v.padron)} clientes · 👣 hoy ${pl(vis, 'visitado', 'visitados')}${conf ? ` · ⏳ ${pl(conf, 'marca', 'marcas')}` : ''}</div></div>
      <div style="text-align:right"><div class="num" style="font-weight:800">✅ ${v.cumplidos}/${v.totalInd}</div><div class="small" style="color:var(--ok);font-weight:700">💰 ${fmtP(v.premio)}</div></div><span class="chev">›</span></div>
      <div style="margin-top:10px">${barra(v.cumplidos, v.totalInd, 0, 0)}</div></div>`;
  });
  return h || `<div class="card">${vacio('👥', 'No hay vendedores en esta sucursal')}</div>`;
}
function panelMarcas(lista, avance, agrupar) {
  let h = `<div class="aviso inf">Lo que los vendedores marcan como vendido queda <b>a confirmar</b> hasta que aparezca en la venta. Al publicar un avance nuevo se cruza solo: <b>facturado</b> si ya figura, <b>no figura</b> si pasó la fecha y no está.</div>`;
  let algo = false, grupoAnt = null;
  lista.forEach(v => {
    const V = ver('vendedores/' + v.id), M = ver('marcas/' + avance.mes + '/v/' + v.id);
    if (agrupar && v.grupo !== grupoAnt) { grupoAnt = v.grupo; h += `<h3>${esc(v.grupo || '')}</h3>`; }
    if (V === undefined || M === undefined) { h += `<div class="card small muted">${esc(titulo(v.nombre))}: cargando…</div>`; return; }
    if (!V) return;
    const X = armar(V, M || {}, avance.fecha);
    const filas = [];
    X.cli.forEach(c => Object.keys(c.tics || {}).forEach(k => {
      const i = X.inds.findIndex(d => d.k === k); if (i < 0) return;
      filas.push({ c, ind: X.inds[i], e: c.est[i] === 'dd' ? 'ok' : c.est[i], f: c.tics[k] });
    }));
    const n = { ok: 0, cf: 0, nf: 0 }; filas.forEach(f => n[f.e] = (n[f.e] || 0) + 1);
    if (filas.length) algo = true;
    const ab = S.ui.marcasAb === v.id;
    h += `<div class="card" ${filas.length ? `data-a="marcasAb" data-v="${esc(v.id)}" style="cursor:pointer"` : ''}><div class="row"><b class="sp">${esc(titulo(v.nombre))}</b>${filas.length ? `<span class="muted">${ab ? '▾' : '›'}</span>` : ''}</div>
      <div class="ya" style="margin-top:8px">${filas.length ? `<span class="pill cf">⏳ ${fmtN(n.cf)} a confirmar</span><span class="pill ok">✓ ${pl(n.ok, 'facturada', 'facturadas')}</span><span class="pill mal">${pl(n.nf, 'no figura', 'no figuran')}</span>` : `<span class="small muted">Sin marcas este mes</span>`}</div>`;
    if (ab && filas.length) {
      filas.sort((a, b) => ({ nf: 0, cf: 1, ok: 2 }[a.e] - { nf: 0, cf: 1, ok: 2 }[b.e]) || String(b.f).localeCompare(String(a.f)));
      h += `<table class="tb" style="margin-top:10px"><tr><th>Cliente</th><th>Indicador</th><th class="r">Marcó</th></tr>` + filas.map(f =>
        `<tr><td>${esc(titulo(f.c.n))}<div class="small muted">${esc(f.c.c)}</div></td><td>${esc(f.ind.n)}<div><span class="pill ${f.e === 'ok' ? 'ok' : f.e === 'cf' ? 'cf' : 'mal'}">${f.e === 'ok' ? '✓ facturado' : f.e === 'cf' ? 'a confirmar' : 'no figura'}</span></div></td><td class="r num">${fDM(f.f)}</td></tr>`).join('') + `</table>`;
    }
    h += `</div>`;
  });
  if (!algo && !lista.length) h += `<div class="card">${vacio('⏳', 'No hay vendedores')}</div>`;
  return h;
}

/* ============================ ventas (objetivo en ventas) ============================ */
// Datos exportados desde Objetivos de Ventas. ventas/<suc>: lo que ven todos los de la sucursal.
// ventasSup/<suc>: lo que cobra el supervisor (los vendedores no lo pueden leer). fichas/<vendedor>: objetivo del mes.
const AREAS = [['cob', '🥤', 'Coberturas'], ['ven', '💵', 'Ventas'], ['hist', '🗓️', 'Historial']];
function selector(sc) {
  return `<div class="areas">${AREAS.map(([k, ic, t]) => `<button class="${(sc.area || 'cob') === k ? 'on' : ''}" data-a="area" data-k="${k}"><span>${ic}</span>${t}</button>`).join('')}</div>`;
}
const sucDe = vid => String(vid || '').split('__')[0];
const pctV = v => (isFinite(v) ? v * 100 : 0).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
const plata = n => '$' + Math.round(Number(n) || 0).toLocaleString('es-AR');
const plataM = n => { n = Number(n) || 0; return n >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : plata(n); };
const puesto = p => p === 0 ? '🥇' : p === 1 ? '🥈' : p === 2 ? '🥉' : `<span class="pto-n">${p + 1}º</span>`;
// mismo criterio de color que la imagen: verde si llegó, amarillo si va al ritmo del mes, rojo si va atrasado
function estV(av, ideal) { return av >= 1 ? 'ok' : (av >= ideal * .95 ? 'cerca' : 'mal'); }
function pillV(av, ideal, obj) { if (!(obj > 0)) return `<span class="pill gr">sin objetivo</span>`; const e = estV(av, ideal); return `<span class="pill ${e}">${e === 'ok' ? '🟢' : e === 'cerca' ? '🟡' : '🔴'} ${pctV(av)}</span>`; }
function barraV(av, ideal) {
  const e = estV(av, ideal);
  return `<div class="bar gr"><i class="${e === 'ok' ? 'ok' : e === 'cerca' ? 'cerca' : ''}" style="width:${Math.max(0, Math.min(100, av * 100)).toFixed(1)}%"></i>${ideal > 0 && ideal < 1 ? `<em style="left:${(ideal * 100).toFixed(1)}%"></em>` : ''}</div>`;
}
function dato(t, v, c) { return `<div class="dt"><span>${t}</span><b class="num"${c ? ` style="color:var(--${c})"` : ''}>${v}</b></div>`; }
function pideVentas(id) {
  const P = ver('publico/ventas'); if (P === undefined) return { h: cargando() };
  if (!P) return { h: `<div class="card">${vacio('💵', 'Todavía no hay ventas publicadas', 'Apenas administración las publique, las vas a ver acá.')}</div>` };
  const D = ver('ventas/' + id); if (D === undefined) return { h: cargando() };
  if (S.errs['ventas/' + id]) return { h: `<div class="card">${vacio('🔒', 'No se pudieron abrir las ventas', esc(msgErr({ code: S.errs['ventas/' + id] })))}</div>` };
  if (!D) return { h: `<div class="card">${vacio('🔎', 'Esta sucursal no está en el último avance de ventas')}</div>` };
  return { P, D };
}
const diaTxt = D => D.diasT > 0 ? `Día hábil ${D.diasT} de ${D.diasM} · ${D.diasR > 0 ? 'queda' + (D.diasR === 1 ? ' 1 día' : 'n ' + D.diasR + ' días') : 'último día'}` : `Arranca el mes · ${D.diasM} días hábiles`;
// total coberturas + ventas (solo si los dos son del mismo mes)
function tarjetaTotal(o) {
  const c = Number(o.cob) || 0, v = Number(o.ven) || 0;
  return `<div class="card total"><div class="small">💰 ${esc(o.t)}</div><div class="pm num">${plata(c + v)}</div>
    <div class="suma"><span>🥤 Coberturas <b>${plata(c)}</b></span><span>+</span><span>💵 Ventas <b>${plata(v)}</b></span></div></div>`;
}
function totalVend(sc, V, avance) {
  const P = ver('publico/ventas'); if (!P || !V || !avance || P.mes !== avance.mes || V.mes !== P.mes) return '';
  const D = ver('ventas/' + sucDe(sc.id)); const f = D && D.filas.find(x => x.vid === sc.id); if (!f) return '';
  return tarjetaTotal({ t: sc.modo === 'lectura' ? 'En total va cobrando este mes' : 'En total vas cobrando este mes', cob: V.premio, ven: f.total });
}
function totalSup(sc, avance) {
  const P = ver('publico/ventas'); if (!P || !avance || P.mes !== avance.mes) return '';
  let c = 0, v = 0; for (const id of (sc.lista && sc.lista.length ? sc.lista : [sc.id])) { const a = ver('sucursales/' + id), b = ver('ventasSup/' + id); if (!a || !b) return ''; c += Number(a.premioSup) || 0; v += Number(b.total) || 0; }
  return tarjetaTotal({ t: (sc.modo === 'propio' ? 'En total vas cobrando este mes' : 'El supervisor va cobrando este mes') + (sc.lista && sc.lista.length > 1 ? ' (las ' + sc.lista.length + ' zonas)' : ''), cob: c, ven: v });
}
function tablaPos(D, vid, yo) {
  const max = Math.max(1, ...D.filas.map(f => f.vendido));
  let h = `<div class="card pl">`;
  D.filas.forEach(f => {
    const k = 'pos:' + (f.vid || f.nombre), ab = S.ui.pos === k, mio = vid && f.vid === vid;
    h += `<div class="pos ${mio ? 'mio' : ''}" data-a="pos" data-k="${esc(k)}"><div class="row"><span class="med">${puesto(f.pos)}</span><div class="sp" style="min-width:0"><b class="nom">${esc(titulo(f.nombre))}${mio && yo ? ' <span class="pill inf">vos</span>' : ''}</b>
      <div class="small muted num">Vendió ${plata(f.vendido)}</div></div><div style="text-align:right">${pillV(f.avance, D.idealPct, f.objetivo)}<div class="small num" style="color:var(--ok);font-weight:700;margin-top:3px">💰 ${plata(f.total)}</div></div><span class="chev">${ab ? '▾' : '›'}</span></div>
      <div class="bar fina"><i class="${mio ? '' : 'gris'}" style="width:${(f.vendido / max * 100).toFixed(1)}%"></i></div>
      ${ab ? `<div class="dts">${dato('🎯 Objetivo', plata(f.objetivo))}${dato('🛒 Vendido', plata(f.vendido))}${dato('📈 Avance', pctV(f.avance), estV(f.avance, D.idealPct))}${dato('📉 Falta', plata(f.falta))}${dato('📅 Ideal a la fecha', plata(f.ideal))}${dato('👉 Por día que queda', plata(f.idealDia))}${dato('🏅 % de premio', pctV(f.escPct))}${dato('🏆 Premio', plata(f.premio))}${dato('➕ Comisión por excedente', f.exced > 0 ? plata(f.exced) : 'Sin comisión')}${dato('💰 Total a cobrar', plata(f.total), 'ok')}</div>` : ''}</div>`;
  });
  const t = D.tot, ab = S.ui.pos === 'pos:tot';
  h += `<div class="pos tot" data-a="pos" data-k="pos:tot"><div class="row"><span class="med">👥</span><div class="sp"><b>Total vendedores</b><div class="small muted num">Vendieron ${plata(t.vendido)}</div></div><div style="text-align:right">${pillV(t.avance, D.idealPct, t.objetivo)}<div class="small num" style="color:var(--ok);font-weight:700;margin-top:3px">💰 ${plata(t.total)}</div></div><span class="chev">${ab ? '▾' : '›'}</span></div>
    ${ab ? `<div class="dts">${dato('🎯 Objetivo', plata(t.objetivo))}${dato('📉 Falta', plata(t.falta))}${dato('📅 Ideal a la fecha', plata(t.ideal))}${dato('👉 Por día que queda', plata(t.idealDia))}${dato('🏆 Premios', plata(t.premio))}${dato('➕ Comisiones', t.exced > 0 ? plata(t.exced) : 'Sin comisión')}</div>` : ''}</div>`;
  D.extras.forEach(e => { h += `<div class="pos ext"><div class="row"><span class="med">🏪</span><div class="sp">${esc(titulo(e.nombre))}</div><span class="num">${plata(e.vendido)}</span></div></div>`; });
  return h + `</div>`;
}
const leyendaV = `<div class="leyenda"><span class="pill ok">🟢 llegó al objetivo</span><span class="pill cerca">🟡 al ritmo del mes</span><span class="pill mal">🔴 atrasado</span></div>`;
function tarjetaSucV(D, nom) {
  return `<h3>🏢 ${esc(nom)}</h3><div class="card"><div class="row"><b class="sp">Avance de toda la ${D.zona ? 'zona' : 'sucursal'}</b>${pillV(D.avance, D.idealPct, D.objetivo)}</div>
    <div style="margin:10px 0">${barraV(D.avance, D.idealPct)}</div><div class="dts sb">${dato('🎯 Objetivo', plata(D.objetivo))}${dato('🛒 Vendido', plata(D.vendido))}${dato('📉 Falta', plata(D.falta))}${dato('📅 Ideal a la fecha', plata(D.ideal))}</div></div>`;
}
function vendVentas(sc, V, avance) {
  const q = pideVentas(sucDe(sc.id)); if (q.h) return q.h;
  const D = q.D, f = D.filas.find(x => x.vid === sc.id), yo = sc.modo !== 'lectura';
  let h = totalVend(sc, V, avance);
  if (!f) h += `<div class="aviso inf">${yo ? 'No aparecés' : 'No aparece'} en la lista de ventas de este mes.</div>`;
  else {
    const e = estV(f.avance, D.idealPct), arr = !(D.diasT > 0);
    const msg = arr ? '🚀 ¡Arranca el mes! Mirá «' + (yo ? 'Mi' : 'Su') + ' objetivo».' : e === 'ok' ? (yo ? '🎉 ¡Llegaste al objetivo!' : '🎉 Llegó al objetivo') : e === 'cerca' ? (yo ? '👍 Vas al ritmo del mes' : '👍 Va al ritmo del mes') : `⚠️ A esta fecha ${yo ? 'tendrías' : 'tendría'} que llevar ${plata(f.ideal)}`;
    h += `<div class="card premio"><div class="row"><div class="big">${f.pos < 3 && !arr ? puesto(f.pos) : '💵'}</div><div class="sp"><div class="small muted">${yo ? 'Por ventas vas ganando' : 'Por ventas va ganando'}</div><div class="pm num">${plata(f.total)}</div>
      <div class="small muted">${arr ? 'Todavía no hay ventas de este mes' : `${yo ? 'Estás' : 'Está'} <b>${f.pos + 1}º de ${D.filas.length}</b>`}${arr ? '' : ' · premio ' + plata(f.premio)}${f.exced > 0 ? ' + comisión ' + plata(f.exced) : ''}</div></div></div>
      <div class="row" style="margin:12px 0 6px"><b class="sp">${yo ? 'Tu' : 'Su'} avance</b>${pillV(f.avance, D.idealPct, f.objetivo)}</div>${barraV(f.avance, D.idealPct)}
      <div class="msgv ${e}">${msg}</div>
      <div class="kpis"><div class="kpi"><div class="l">🎯 Objetivo</div><div class="v2 num">${plata(f.objetivo)}</div></div><div class="kpi"><div class="l">🛒 Vendido</div><div class="v2 num">${plata(f.vendido)}</div></div>
        <div class="kpi"><div class="l">📉 ${yo ? 'Te falta' : 'Le falta'}</div><div class="v2 num">${f.falta > 0 ? plata(f.falta) : '✓ Nada'}</div></div><div class="kpi"><div class="l">👉 ${yo ? 'Tenés' : 'Tiene'} que vender por día</div><div class="v2 num">${f.idealDia > 0 ? plata(f.idealDia) : '✓ Cumplido'}</div></div></div></div>`;
  }
  h += `<h3>🏅 Tabla de posiciones</h3><div class="tip">👆 Tocá un vendedor para ver todos sus números.</div>${leyendaV}${tablaPos(D, sc.id, yo)}`;
  return h + tarjetaSucV(D, nombreSuc(sucDe(sc.id)));
}
function tarjetaFicha(F, yo) {
  return `<div class="card"><div class="row"><div class="big" style="font-size:36px">🎯</div><div class="sp"><div class="small muted">${yo ? 'Tu objetivo' : 'Objetivo'} de ${esc(F.periodo)}</div><div class="pm2 num">${plata(F.objetivo)}</div>
      <div class="small">${F.variacion >= 0 ? '▲ +' : '▼ '}${pctV(F.variacion)} contra ${esc(F.periodoAnterior || 'el mes anterior')}</div></div></div>
    <div class="cobra">💰 Si ${yo ? 'llegás' : 'llega'} al 100% ${yo ? 'cobrás' : 'cobra'} <b class="num">${plata(F.premio100)}</b></div>
    <div class="dts sb">${dato(`🛒 ${yo ? 'Vendiste' : 'Vendió'} en ${esc(F.periodoAnterior || 'el mes anterior')}`, plata(F.anterior))}${dato('👉 Por día hábil', plata(F.porDia))}${dato('📆 Por semana (5 días)', plata(F.porDia * 5))}${dato('📅 Días hábiles', F.dias)}${dato('🏅 Puesto', F.pos + 1 + 'º · ' + pctV(F.escPct))}${dato('🏢 Objetivo de la ' + (F.zona ? 'zona' : 'sucursal'), plata(F.objSuc))}</div>
    <div class="small muted" style="margin-top:10px">🏅 El puesto sale de lo vendido en ${esc(F.periodoAnterior || 'el mes anterior')}: el premio es el ${pctV(F.escPct)} de la base de ${plata(F.basicoVend)}.${F.modoPremio === 'actual' ? ' Durante el mes el puesto puede cambiar según lo que venda cada uno.' : ''}<br>➕ Si ${yo ? 'superás' : 'supera'} el objetivo, además ${yo ? 'cobrás' : 'cobra'} el ${(F.excVendPct * 100).toLocaleString('es-AR', { maximumFractionDigits: 2 })}% de lo que se pasa, sin IVA.<br>📉 Si no ${yo ? 'llegás' : 'llega'}, el premio se paga en proporción al avance.</div></div>`;
}
function vendFicha(sc) {
  const P = ver('publico/ventas'), F = ver('fichas/' + sc.id), yo = sc.modo !== 'lectura';
  if (F === undefined || P === undefined) return cargando();
  if (!F || !P || F.mes !== P.mes) return `<div class="card">${vacio('🎯', 'Todavía no está cargado ' + (yo ? 'tu' : 'su') + ' objetivo del mes')}</div>`;
  return tarjetaFicha(F, yo);
}
function sucVentas(sc, avance) {
  const q = pideVentas(sc.id); if (q.h) return q.h;
  const D = q.D, U = ver('ventasSup/' + sc.id), mio = sc.modo === 'propio';
  let h = totalSup(sc, avance);
  if (U) h += `<div class="card premio"><div class="row"><div class="big">💵</div><div class="sp"><div class="small muted">${mio ? 'Por ventas vas cobrando' : 'El supervisor cobra por ventas'}${sc.lista && sc.lista.length > 1 ? ' en esta zona' : ''}</div><div class="pm num">${plata(U.total)}</div>
    <div class="small muted">Premio ${plata(U.premio)}${U.exced > 0 ? ' + comisión ' + plata(U.exced) : ''} · al 100% son ${plata(U.full)}</div></div></div></div>`;
  h += tarjetaSucV(D, nombreSuc(sc.id)) + `<h3>🏅 Vendedores en orden de venta</h3><div class="tip">👆 Tocá un vendedor para ver todos sus números.</div>${leyendaV}${tablaPos(D, null, false)}`;
  return h;
}
function sucFichas(sc) {
  const q = pideVentas(sc.id); if (q.h) return q.h;
  const D = q.D, U = ver('ventasSup/' + sc.id);
  let h = `<div class="card"><div class="row"><div class="big" style="font-size:36px">🎯</div><div class="sp"><div class="small muted">Objetivo de la ${D.zona ? 'zona' : 'sucursal'} · ${esc(q.P.periodo)}</div><div class="pm2 num">${plata(D.objetivo)}</div><div class="small">👉 ${plata(D.porDia)} por día hábil · ${D.diasM} días</div></div></div>
    ${U ? `<div class="cobra">💰 Si se llega al 100%, ${sc.modo === 'propio' ? 'cobrás' : 'el supervisor cobra'} <b class="num">${plata(U.full)}</b></div>` : ''}</div>`;
  const fs = D.filas.map(f => ver('fichas/' + f.vid));
  if (fs.some(f => f === undefined)) return h + cargando();
  const l = fs.filter(f => f && f.mes === q.P.mes).sort((a, b) => a.pos - b.pos);
  if (!l.length) return h + `<div class="card">${vacio('🎯', 'No hay objetivos individuales cargados')}</div>`;
  h += `<h3>🎯 Objetivo de cada vendedor</h3>`;
  l.forEach(F => {
    const ab = S.ui.ficha === F.vid;
    h += `<div class="card" style="padding:12px 14px;cursor:pointer;margin-bottom:8px" data-a="ficha" data-v="${esc(F.vid)}"><div class="row"><div class="sp"><b>🧑‍💼 ${esc(titulo(F.nombre))}</b><div class="small muted">Al 100% cobra ${plata(F.premio100)}</div></div><b class="num">${plata(F.objetivo)}</b><span class="chev">${ab ? '▾' : '›'}</span></div></div>${ab ? tarjetaFicha(F, false) : ''}`;
  });
  return h;
}
function sucTotales(sc, avance) {
  const q = pideVentas(sc.id); if (q.h) return q.h;
  const D = q.D, C = ver('sucursales/' + sc.id);
  if (C === undefined) return cargando();
  if (!C || q.P.mes !== avance.mes) return `<div class="card">${vacio('💰', 'El total aparece cuando estén las dos cosas del mismo mes', `Ventas es de ${esc(mesNombre(q.P.mes))} y coberturas de ${esc(mesNombre(avance.mes))}.`)}</div>`;
  const m = new Map(); C.vendedores.forEach(v => m.set(v.id, { n: v.nombre, c: Number(v.premio) || 0, v: 0 }));
  D.filas.forEach(f => { const x = m.get(f.vid) || { n: f.nombre, c: 0, v: 0 }; x.v = f.total; m.set(f.vid || f.nombre, x); });
  const l = [...m.values()].sort((a, b) => (b.c + b.v) - (a.c + a.v)), s = l.reduce((a, x) => ({ c: a.c + x.c, v: a.v + x.v }), { c: 0, v: 0 });
  return totalSup(sc, avance) + `<h3>💰 Lo que va cobrando cada vendedor</h3><div class="card pl"><table class="tb vt"><tr><th>Vendedor</th><th class="r">🥤 Cob.</th><th class="r">💵 Ventas</th><th class="r">Total</th></tr>${l.map(x => `<tr><td>${esc(titulo(x.n))}</td><td class="r num">${plata(x.c)}</td><td class="r num">${plata(x.v)}</td><td class="r num"><b style="color:var(--ok)">${plata(x.c + x.v)}</b></td></tr>`).join('')}<tr style="background:var(--suave)"><td><b>Total</b></td><td class="r num"><b>${plata(s.c)}</b></td><td class="r num"><b>${plata(s.v)}</b></td><td class="r num"><b>${plata(s.c + s.v)}</b></td></tr></table></div>`;
}

/* ============================ historial por mes ============================ */
/* ---------- comparar los meses: columnas para tocar (Historial y Resumen) ---------- */
const mayus = s => String(s).replace(/^./, q => q.toUpperCase());
const mesCorto = m => mayus(MESES[+m.slice(5) - 1].slice(0, 3));
const mesSolo = m => MESES[+m.slice(5) - 1];
const mesSig = m => { const [y, n] = m.split('-').map(Number); return n === 12 ? (y + 1) + '-01' : y + '-' + String(n + 1).padStart(2, '0'); };
// "en curso" solo mientras ese mes no terminó en el calendario
const enCurso = (m, act) => m === act && m >= hoyISO().slice(0, 7);
const indOk = i => !!i.dada || (i.obj > 0 && i.cub >= i.obj);
// D: [{ m, t (valor), o (objetivo, 0 si no hay), lab, seg: [[color, valor]] }]
function colsMes(D, sel, act, k, a) {
  const mx = Math.max(...D.map(d => Math.max(d.t, d.o || 0)), 1);
  return `<div class="cols" data-k="${esc(k)}">${D.map(d => `<button class="${d === sel ? 'on' : ''}" data-a="${a}" data-m="${d.m}" aria-pressed="${d === sel}" aria-label="${esc(mesNombre(d.m))}: ${esc(d.lab)}"><span class="cv num">${esc(d.lab)}</span><span class="cb">${d.o > 0 ? `<em style="bottom:${(d.o / mx * 100).toFixed(1)}%"></em>` : ''}<span class="pila${enCurso(d.m, act) ? ' cur' : ''}" style="height:${(d.t / mx * 100).toFixed(1)}%">${d.seg.filter(s => s[1] > 0).reverse().map(s => `<i class="${s[0]}" style="flex:${s[1]}"></i>`).join('')}</span></span><span class="cm">${mesCorto(d.m)}</span></button>`).join('')}</div>`;
}
const MET = [['ven', '💵 Ventas'], ['cob', '🥤 Coberturas'], ['pag', '💰 Premios']];
const segMet = (act, a) => `<div class="seg">${MET.map(([k, t]) => `<button class="${act === k ? 'on' : ''}" data-a="${a}" data-k="${k}">${t}</button>`).join('')}</div>`;
const contra = (ant, t, c) => ant ? dato('↔️ Contra ' + mesSolo(ant.m), t, c) : '';
const mas = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtN(Math.abs(n));
const dif = (a, b) => b > 0 ? (a >= b ? '+' : '−') + pctV(Math.abs(a / b - 1)) : '–';
const unSolo = (D, que) => D.length === 1 ? `<div class="small muted" style="margin-top:10px">📌 ${mayus(mesSolo(D[0].m))} es el primer mes guardado de ${que}. Cuando se publique ${mesSolo(mesSig(D[0].m))}, aparece al lado para comparar.</div>` : '';
function compMeses(L, sup, act, path) {
  const q = S.ui.cmp || (S.ui.cmp = { met: 'ven', quien: '', ind: '', mes: '' }), K = L.slice().sort((a, b) => a.id.localeCompare(b.id)).slice(-12);
  const gente = new Map();   // supervisor y administración pueden mirar un vendedor en particular
  if (sup) K.slice().reverse().forEach(x => { ((x.data.cob || {}).vendedores || []).forEach(v => gente.has(v.id) || gente.set(v.id, v.nombre)); ((x.data.ven || {}).filas || []).forEach(f => gente.has(f.vid) || gente.set(f.vid, f.nombre)); });
  const vd = gente.has(q.quien) ? q.quien : '';
  const F = K.map(x => {
    const C = x.data.cob, V = x.data.ven, v = vd ? V && (V.filas || []).find(f => f.vid === vd) : V, c = vd ? C && (C.vendedores || []).find(w => w.id === vd) : C;
    return { m: x.id, v, c, pv: v ? (sup && !vd ? v.sup && v.sup.total : v.total) : null, pc: c ? (sup && !vd ? c.premioSup : c.premio) : null };
  });
  const inds = []; if (!vd) F.slice().reverse().forEach(x => ((x.c && x.c.inds) || []).forEach(i => inds.includes(i.n) || inds.push(i.n)));
  const ind = q.met === 'cob' && inds.includes(q.ind) ? q.ind : '', deInd = x => ((x.c && x.c.inds) || []).find(i => i.n === ind);
  let D, pie;
  if (q.met === 'ven') { D = F.filter(x => x.v && x.v.vendido > 0).map(x => ({ m: x.m, x, t: x.v.vendido, o: x.v.objetivo > 0 ? x.v.objetivo : 0, lab: plataC(x.v.vendido), seg: [['c2', x.v.vendido]] })); pie = '━ Objetivo del mes.'; }
  else if (q.met === 'cob') {
    D = ind ? F.filter(deInd).map(x => { const i = deInd(x); return { m: x.m, x, i, t: i.cub, o: i.obj, lab: fmtN(i.cub), seg: [['c1', i.cub]] }; }) : F.filter(x => x.c).map(x => ({ m: x.m, x, t: x.c.cumplidos, o: x.c.totalInd, lab: x.c.cumplidos + '/' + x.c.totalInd, seg: [['c1', x.c.cumplidos]] }));
    pie = ind ? '━ Objetivo de clientes.' : '━ Total de indicadores.';
  } else { D = F.filter(x => x.pv != null && x.pc != null).map(x => ({ m: x.m, x, t: x.pv + x.pc, o: 0, lab: plataC(x.pv + x.pc), seg: [['c1', x.pc], ['c2', x.pv]] })); pie = ''; }
  let h = `<div class="card"><h2 style="margin:0">📊 Comparar los meses</h2>${segMet(q.met, 'cmpMet')}`;
  if (sup && gente.size) h += `<select class="tx chs" data-cmp="quien" id="cmpq" aria-label="De quién">${[['', '🏢 Toda la sucursal']].concat([...gente].map(([id, n]) => [id, '🧑‍💼 ' + titulo(n)]).sort((a, b) => a[1].localeCompare(b[1]))).map(([id, n]) => `<option value="${esc(id)}" ${id === vd ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  if (q.met === 'cob' && inds.length) h += `<select class="tx chs" data-cmp="ind" id="cmpi" aria-label="Qué indicador"><option value="">✅ Indicadores cumplidos</option>${inds.slice().sort((a, b) => a.localeCompare(b)).map(n => `<option value="${esc(n)}" ${n === ind ? 'selected' : ''}>${iconoInd(n)} ${esc(n)}</option>`).join('')}</select>`;
  const que = q.met === 'ven' ? 'ventas' : q.met === 'cob' ? 'coberturas' : 'premios';
  if (!D.length) return h + `<div class="small muted" style="margin:14px 2px 4px">Todavía no hay meses guardados de ${que}${vd ? ' de este vendedor' : ''}.</div></div>`;
  const sel = D.find(d => d.m === q.mes) || D[D.length - 1], ant = D[D.indexOf(sel) - 1], cur = enCurso(sel.m, act);
  if (q.met === 'pag') h += `<div class="leg"><span><i class="c1"></i>Coberturas</span><span><i class="c2"></i>Ventas</span></div>`;
  h += colsMes(D, sel, act, path + q.met + vd + ind, 'cmpMes') + `<div class="small muted" style="margin:2px 0 10px">${pie}${D.length > 1 ? ' 👆 Tocá una columna.' : ''}</div>
    <div class="det2"><b>${esc(mayus(mesNombre(sel.m)))}</b>${cur ? ' <span class="pill inf">en curso</span>' : ''}<div class="dts sb" style="margin-top:8px">`;
  if (q.met === 'ven') h += dato('🛒 Vendido', plata(sel.t)) + dato('🎯 Objetivo', sel.o ? plata(sel.o) : 'Sin dato') + dato('📈 Avance', sel.o ? pctV(sel.t / sel.o) : '–', sel.o && sel.t >= sel.o ? 'ok' : '') + contra(ant, ant && dif(sel.t, ant.t), ant && (sel.t >= ant.t ? 'ok' : cur ? '' : 'mal'));
  else if (q.met === 'pag') h += dato('🥤 Coberturas', plata(sel.x.pc)) + dato('💵 Ventas', plata(sel.x.pv)) + dato(cur ? '💰 Va cobrando' : '💰 Cobró', plata(sel.t), 'ok') + contra(ant, ant && (sel.t >= ant.t ? '+' : '−') + plata(Math.abs(sel.t - ant.t)), ant && (sel.t >= ant.t ? 'ok' : cur ? '' : 'mal'));
  else if (ind) h += dato('👥 Clientes', fmtN(sel.t)) + dato('🎯 Objetivo', fmtN(sel.o)) + dato(indOk(sel.i) ? '✅ Cumplido' : '❌ Faltaron', indOk(sel.i) ? (sel.i.dada ? 'Dado por cumplido' : 'Sí') : fmtN(sel.o - sel.t), indOk(sel.i) ? 'ok' : 'mal') + contra(ant, ant && mas(sel.t - ant.t), ant && (sel.t >= ant.t ? 'ok' : cur ? '' : 'mal'));
  else h += dato('✅ Cumplidos', sel.x.c.cumplidos + ' de ' + sel.x.c.totalInd) + contra(ant, ant && mas(sel.t - ant.t), ant && (sel.t >= ant.t ? 'ok' : cur ? '' : 'mal'));
  h += `</div>`;
  if (q.met === 'cob' && !ind && !vd && ant && sel.x.c.inds && ant.x.c.inds) {   // qué indicadores cambiaron de un mes al otro
    const A = new Map(ant.x.c.inds.map(i => [i.n, i])), sube = sel.x.c.inds.filter(i => indOk(i) && A.has(i.n) && !indOk(A.get(i.n))), baja = sel.x.c.inds.filter(i => !indOk(i) && A.has(i.n) && indOk(A.get(i.n)));
    const ls = l => l.map(i => `<div style="padding:2px 0 2px 6px">${iconoInd(i.n)} ${esc(i.n)}</div>`).join('');
    if (sube.length) h += `<div class="small" style="margin-top:10px"><b style="color:var(--ok)">⬆️ Cumple y en ${mesSolo(ant.m)} no:</b>${ls(sube)}</div>`;
    if (baja.length && !cur) h += `<div class="small" style="margin-top:10px"><b style="color:var(--mal)">⬇️ En ${mesSolo(ant.m)} cumplía y ahora no:</b>${ls(baja)}</div>`;
    if (!sube.length && !baja.length && !cur) h += `<div class="small muted" style="margin-top:8px">Se cumplieron los mismos indicadores que en ${mesSolo(ant.m)}.</div>`;
  }
  if (cur && ant) h += `<div class="small muted" style="margin-top:8px">⏳ ${mayus(mesSolo(sel.m))} todavía no terminó: la comparación se completa al cierre.</div>`;
  return h + `</div>${unSolo(D, que)}</div>`;
}

function historial(path, sup) {
  const L = verCol(path); if (L === undefined) return cargando('Buscando los meses anteriores…');
  if (S.errs['col:' + path]) return `<div class="card">${vacio('🔒', 'No se pudo abrir el historial', esc(msgErr({ code: S.errs['col:' + path] })))}</div>`;
  if (!L.length) return `<div class="card">${vacio('🗓️', 'Todavía no hay meses guardados', 'Se guardan solos cada vez que se publica un avance.')}</div>`;
  const act = [(S.docs['publico/avance'] || {}).mes || '', (S.docs['publico/ventas'] || {}).mes || ''].sort().pop();
  let h = compMeses(L, sup, act, path) + `<h3>🗓️ Mes por mes</h3><div class="tip">👆 Tocá un mes para ver el detalle.</div>`;
  L.slice().sort((a, b) => b.id.localeCompare(a.id)).forEach(x => {
    const m = x.id, c = x.data.cob, v = x.data.ven, ab = S.ui.hist === m, cobra = c && (sup ? c.premioSup : c.premio), vt = v && (sup ? v.sup && v.sup.total : v.total);
    h += `<div class="card"><div class="row" data-a="hist" data-m="${esc(m)}" style="cursor:pointer"><div class="sp"><b style="font-size:16px">🗓️ ${esc(mesNombre(m).replace(/^./, q => q.toUpperCase()))}</b>${enCurso(m, act) ? ' <span class="pill inf">en curso</span>' : ''}
      <div class="hl">${v ? `<span>💵 Ventas: ${v.objetivo > 0 ? `<b>${pctV(v.vendido / v.objetivo)}</b> del objetivo` : `<b>${plataM(v.vendido)}</b>`}</span>` : `<span class="muted">💵 Ventas: sin datos</span>`}${c ? `<span>🥤 Coberturas: <b>${c.cumplidos} de ${c.totalInd}</b></span>` : `<span class="muted">🥤 Coberturas: sin datos</span>`}</div></div>
      <div style="text-align:right">${c && vt != null ? `<div class="small muted">${enCurso(m, act) ? 'va cobrando' : 'cobró'}</div><b class="num" style="color:var(--ok)">${plata(cobra + vt)}</b>` : ''}</div><span class="chev">${ab ? '▾' : '›'}</span></div>`;
    if (ab) {
      if (v) {
        h += `<div class="sec-t">💵 Ventas${v.pos != null ? ` · ${v.pos + 1}º de ${v.de}` : ''}</div><div class="dts sb">${dato('🎯 Objetivo', v.objetivo > 0 ? plata(v.objetivo) : 'Sin dato')}${dato('🛒 Vendido', plata(v.vendido))}${dato('📈 Avance', v.objetivo > 0 ? pctV(v.vendido / v.objetivo) : '–')}${dato(sup ? '💰 Supervisor' : enCurso(m, act) ? '💰 Va cobrando' : '💰 Cobró', vt != null ? plata(vt) : 'No quedó guardado', vt != null ? 'ok' : '')}</div>`;
        if (v.filas) h += `<table class="tb vt" style="margin-top:8px"><tr><th>Vendedor</th><th class="r">Vendido</th><th class="r">Avance</th><th class="r">${enCurso(m, act) ? 'Va cobrando' : 'Cobró'}</th></tr>${v.filas.map(f => `<tr><td>${puesto(f.pos)} ${esc(titulo(f.nombre))}</td><td class="r num">${plata(f.vendido)}</td><td class="r num">${f.objetivo > 0 ? pctV(f.vendido / f.objetivo) : '–'}</td><td class="r num">${f.total != null ? plata(f.total) : '–'}</td></tr>`).join('')}</table>`;
      }
      if (c) {
        h += `<div class="sec-t">🥤 Coberturas · al ${fDM(c.fecha)}</div><div class="dts sb">${dato('✅ Cumplidos', c.cumplidos + ' de ' + c.totalInd)}${dato(sup ? '💰 Supervisor' : enCurso(m, act) ? '💰 Va cobrando' : '💰 Cobró', plata(cobra), 'ok')}</div>`;
        if (c.vendedores) h += `<table class="tb vt" style="margin-top:8px"><tr><th>Vendedor</th><th class="r">Cumplidos</th><th class="r">${enCurso(m, act) ? 'Va cobrando' : 'Cobró'}</th></tr>${c.vendedores.map(q => `<tr><td>${esc(titulo(q.nombre))}</td><td class="r num">${q.cumplidos} de ${q.totalInd}</td><td class="r num">${plata(q.premio)}</td></tr>`).join('')}</table>`;
        h += `<table class="tb vt" style="margin-top:8px"><tr><th>Indicador</th><th class="r">Tuvo</th><th class="r">Objetivo</th><th class="r"></th></tr>${c.inds.map(i => { const ok = i.dada || (i.obj > 0 && i.cub >= i.obj); return `<tr><td>${iconoInd(i.n)} ${esc(i.n)}</td><td class="r num">${fmtN(i.cub)}</td><td class="r num">${fmtN(i.obj)}</td><td class="r"><span class="fv ${ok ? 'ok' : 'mal'}">${ok ? '✓' : '−' + fmtN(i.obj - i.cub)}</span></td></tr>`; }).join('')}</table>`;
      }
    }
    h += `</div>`;
  });
  return h;
}

/* ============================ publicar: ventas e historial ============================ */
const SUC_VENTAS = { sm: '1_action_s_a_s', va: '5_action_sucursal_villa_angela', zn: 'zn_zona_nueva_villa_angela' };
const slugV = s => norm(s).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'x';
function sucVId(k, idx) {
  const l = (idx && idx.sucursales) || [], f = k === 'zn' ? l.find(s => s.zona) : k === 'va' ? l.find(s => !s.zona && String(s.id).includes('villa_angela')) : l.find(s => String(s.id).startsWith('1_'));
  return f ? f.id : SUC_VENTAS[k];
}
// enlaza cada vendedor de Objetivos de Ventas con el de Coberturas: por lo que eligió administración, o por el nombre
function enlaceV(k, f, idx, enl) {
  const suc = sucVId(k, idx), vs = ((idx && idx.vendedores) || []).filter(v => v.sucursal === suc), key = k + '_' + f.cod;
  if (enl && enl[key] && vs.some(v => v.id === enl[key])) return { vid: enl[key], ok: true };
  const vid = suc + '__' + slugV(f.nombre); if (vs.some(v => v.id === vid)) return { vid, ok: true };
  const pal = s => slugV(String(s).replace(/\(.*?\)/g, '')).split('_').sort().join('_'), eq = vs.filter(v => pal(v.nombre) === pal(f.nombre));
  if (eq.length === 1) return { vid: eq[0].id, ok: true };
  return { vid, ok: false, key, vs };
}
function sinEnlace(d, idx, enl) { const o = []; d.sucursales.forEach(s => s.filas.forEach(f => { const e = enlaceV(s.k, f, idx, enl); if (!e.ok) o.push(Object.assign({ nombre: f.nombre, k: s.k }, e)); })); return o; }
async function opsVentas(d, idx, enl, soloHist) {
  const ops = [], vids = [];
  for (const s of d.sucursales) {
    const id = sucVId(s.k, idx), zona = s.k === 'zn', { sup, fichas, filas, k, ...pub } = s;
    const fl = filas.map(f => { const vid = enlaceV(k, f, idx, enl).vid; vids.push(vid); return Object.assign({}, f, { vid }); });
    if (!soloHist) {
      ops.push({ path: 'ventas/' + id, data: Object.assign({}, pub, { filas: fl, zona, mes: d.mes, periodo: d.periodo, hasta: d.hasta || '' }) });
      ops.push({ path: 'ventasSup/' + id, data: Object.assign({}, sup, { mes: d.mes }) });
      (fichas || []).forEach(f => { const vid = enlaceV(k, f, idx, enl).vid; ops.push({ path: 'fichas/' + vid, data: Object.assign({}, f, { vid, mes: d.mes, periodo: d.periodo, periodoAnterior: d.periodoAnterior, dias: s.diasM, objSuc: s.objetivo, basicoVend: s.basicoVend, excVendPct: s.excVendPct, zona, modoPremio: d.modoPremio }) }); });
    }
    ops.push({ path: `histSuc/${id}/m/${d.mes}`, merge: true, data: { ven: { objetivo: s.objetivo, vendido: s.vendido, hasta: d.hasta || '', sup: { premio: sup.premio, exced: sup.exced, total: sup.total }, filas: fl.map(f => ({ vid: f.vid, nombre: f.nombre, pos: f.pos, objetivo: f.objetivo, vendido: f.vendido, total: f.total })) } } });
    fl.forEach(f => ops.push({ path: `histVend/${f.vid}/m/${d.mes}`, merge: true, data: { ven: { objetivo: f.objetivo, vendido: f.vendido, premio: f.premio, exced: f.exced, total: f.total, pos: f.pos, de: fl.length, hasta: d.hasta || '' } } }));
  }
  // meses cerrados que trae el archivo: se guardan solo si ese mes todavía no estaba
  for (const h of d.historico || []) for (const s of h.sucursales) {
    const id = sucVId(s.k, idx), p = `histSuc/${id}/m/${h.mes}`, ya = await api.leer(p); if (ya && ya.ven) continue;
    const fl = s.filas.map(f => Object.assign({ vid: enlaceV(s.k, f, idx, enl).vid }, f));
    ops.push({ path: p, merge: true, data: { ven: { objetivo: s.objetivo, vendido: s.vendido, filas: fl.map(f => ({ vid: f.vid, nombre: f.nombre, pos: f.pos, objetivo: f.objetivo, vendido: f.vendido })) } } });
    fl.forEach(f => ops.push({ path: `histVend/${f.vid}/m/${h.mes}`, merge: true, data: { ven: { objetivo: f.objetivo, vendido: f.vendido, pos: f.pos, de: fl.length } } }));
  }
  if (!soloHist) {
    const ant = await api.leer('admin/indiceVentas'), set = new Set(vids);
    ((ant && ant.vids) || []).forEach(v => { if (!set.has(v)) ops.push({ del: true, path: 'fichas/' + v }); });
    ops.push({ path: 'admin/indiceVentas', data: { vids, mes: d.mes, historial: [{ mes: d.mes, hasta: d.hasta || '', publicado: new Date().toISOString() }].concat((ant && ant.historial) || []).slice(0, 40) } });
    ops.push({ path: 'publico/ventas', data: { mes: d.mes, periodo: d.periodo, hasta: d.hasta || '', generado: d.generado || '', t: AHORA } });
  }
  return ops;
}
function opsHistCob(d) {
  const ops = [], ind = l => l.filter(i => !i.info).map(i => ({ n: i.n, obj: i.obj || 0, cub: i.cub || 0, dada: !!i.dada }));
  d.sucursales.forEach(s => ops.push({ path: `histSuc/${s.id}/m/${d.mes}`, merge: true, data: { cob: { fecha: d.fecha, cumplidos: s.cumplidos, totalInd: s.totalInd, premioSup: s.premioSup, padron: s.padron, inds: ind(s.inds), vendedores: s.vendedores.map(v => ({ id: v.id, nombre: v.nombre, cumplidos: v.cumplidos, totalInd: v.totalInd, premio: v.premio, padron: v.padron })) } } }));
  d.vendedores.forEach(v => ops.push({ path: `histVend/${v.id}/m/${d.mes}`, merge: true, data: { cob: { fecha: d.fecha, cumplidos: v.cumplidos, totalInd: v.totalInd, premio: v.premio, padron: v.padron, inds: ind(v.inds) } } }));
  return ops;
}

/* ============================ administración ============================ */
function navAdmin() { return [['sucs', '📊', 'Resumen'], ['marcas', '⏳', 'A confirmar'], ['pub', '⬆️', 'Publicar'], ['usr', '👤', 'Usuarios']]; }
function vistaAdmin(sc, avance) {
  const r = { titulo: sc.tab === 'sucs' ? 'Resumen' : 'Administración', sub: sc.tab === 'sucs' ? (R().suc === 'emp' ? 'Toda la empresa' : nombreSuc(R().suc)) : (S.user.email || ''), nav: navAdmin() };
  const idx = ver('admin/indice');
  let h = '';
  if (sc.tab === 'pub') h = adminPublicar(avance, idx);
  else if (sc.tab === 'usr') h = adminUsuarios(idx);
  else if (!avance) h = sinAvance(true);
  else if (idx === undefined) h = cargando();
  else if (sc.tab === 'marcas') {
    const l = []; (idx && idx.sucursales || []).forEach(s => (idx.vendedores || []).filter(v => v.sucursal === s.id).forEach(v => l.push({ id: v.id, nombre: v.nombre, grupo: nombreSuc(s.id, s) })));
    h = panelMarcas(l, avance, true);
  } else h = adminResumen(idx || {}, avance);
  return Object.assign(r, { cuerpo: h });
}
/* ============================ resumen de la empresa (administración) ============================ */
// Los totales de "Empresa" suman las tres: San Martín, Villa Ángela y la Zona Nueva (siempre se ven separadas abajo).
const COLSUC = ['c1', 'c2', 'c3'];
const R = () => S.ui.res || (S.ui.res = { suc: 'emp', vm: 'av', op: {}, est: 'cerca', mes: null });
const abr = k => !!R().op[k];
const flecha = k => `<span class="chev">${abr(k) ? '▾' : '›'}</span>`;
const plataC = n => { n = Number(n) || 0; return Math.abs(n) >= 1e6 ? '$' + (n / 1e6).toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: Math.abs(n) >= 1e8 ? 0 : 1 }) + ' M' : plata(n); };
const estInd = (i, D) => i.dada || (i.obj > 0 && i.cub >= i.obj) ? 'ok' : estadoFalta(i.obj - i.cub, umbralSuc(D)) === 'cerca' ? 'cerca' : 'mal';
const NEST = { ok: ['🟢', 'cumplidos'], cerca: ['🟡', 'cerca'], mal: ['🔴', 'lejos'] };
function adminResumen(idx, avance) {
  const P = ver('publico/ventas'), r = R(), todas = (idx.sucursales || []).slice();
  if (r.suc !== 'emp' && !todas.some(s => s.id === r.suc)) r.suc = 'emp';
  const L = todas.map((s, i) => ({ id: s.id, n: nombreSuc(s.id, s), zona: s.zona, col: COLSUC[i % 3], C: ver('sucursales/' + s.id), V: P ? ver('ventas/' + s.id) : null, U: P ? ver('ventasSup/' + s.id) : null }));
  const emp = r.suc === 'emp', X = emp ? L : L.filter(x => x.id === r.suc);
  let h = `<div class="chips c4">${[{ id: 'emp', n: 'Empresa' }].concat(L).map(x => `<button class="chip ${r.suc === x.id ? 'on' : ''}" data-a="resSuc" data-s="${esc(x.id)}">${esc(x.n)}</button>`).join('')}</div>
    <div class="row small muted" style="margin:0 4px 10px"><span class="sp">🥤 al ${fDM(avance.fecha)}${P ? ` · 💵 ${P.hasta ? 'al ' + fDM(P.hasta) : esc(P.periodo)}` : ''}</span><button class="btn chico sec" data-a="verComoMenu">👁 Ver como…</button></div>`;
  if (L.some(x => x.C === undefined || (P && (x.V === undefined || x.U === undefined)))) return h + cargando();
  h += resVentas(X, emp, P) + resCob(X, emp, P, avance) + resPagos(X, emp, P, avance) + resMeses(L, X, emp) + resActividad(X, avance);
  h += emp ? `<h3>🏢 Entrar a una sucursal</h3><div class="card pl">${L.map(x => `<div class="pos" data-a="abrirSuc" data-s="${esc(x.id)}"><div class="row"><span class="med">${x.zona ? '🆕' : '🏢'}</span><div class="sp"><b>${esc(x.n)}</b><div class="small muted">${x.C ? `${fmtN(x.C.padron)} clientes · ${x.C.vendedores.length} vendedores` : ''}</div></div><span class="chev">›</span></div></div>`).join('')}</div>`
    : `<button class="btn blk sec" data-a="abrirSuc" data-s="${esc(X[0].id)}">Entrar a ${esc(X[0].n)} ›</button>`;
  return h;
}
// barra de avance con la línea del 100%: la escala se estira si alguno la pasó
function filaAv(o, max) {
  const m = Math.max(1.05, max), e = estV(o.av, o.ideal);
  return `<div class="gb"><i class="${e === 'ok' ? 'ok' : e === 'cerca' ? 'cerca' : 'mal'}" style="width:${o.av > 0 ? Math.max(1, Math.min(100, o.av / m * 100)).toFixed(1) : 0}%"></i><em style="left:${(100 / m).toFixed(1)}%"></em></div>`;
}
const filaMag = (v, max, col) => `<div class="gb"><i class="${col || 'c1'}" style="width:${v > 0 ? Math.max(1, v / Math.max(1, max) * 100).toFixed(1) : 0}%"></i></div>`;
function resVentas(X, emp, P) {
  const r = R(), Y = X.filter(x => x.V);
  if (!P || !Y.length) return `<div class="card">${vacio('💵', 'Todavía no hay ventas publicadas')}</div>`;
  const s = Y.reduce((a, x) => ({ o: a.o + x.V.objetivo, v: a.v + x.V.vendido, i: a.i + x.V.ideal, p: a.p + (x.V.diasT > 0 ? x.V.vendido / x.V.diasT * x.V.diasM : 0), f: a.f + x.V.falta }), { o: 0, v: 0, i: 0, p: 0, f: 0 });
  const av = s.o > 0 ? s.v / s.o : 0, id = s.o > 0 ? s.i / s.o : 0, falta = Math.max(0, s.o - s.v), arr = Y.every(x => !(x.V.diasT > 0));
  let h = `<div class="card"><div class="row"><h2 class="sp" style="margin:0">💵 Ventas · ${esc(P.periodo)}</h2>${pillV(av, id, s.o)}</div>
    <div class="hero num">${plata(s.v)}</div>${barraV(av, id)}
    <div class="dts sb" style="margin-top:12px">${dato('🎯 Objetivo', plata(s.o))}${dato('📉 Falta', falta > 0 ? plata(falta) : '✓ Nada', falta > 0 ? '' : 'ok')}${dato('📅 Ideal a la fecha', plata(s.i))}${arr ? dato('📆 Días hábiles', Y[0].V.diasM) : dato('🔮 A este ritmo cierra', plata(s.p))}</div>
    <div class="seg">${[['av', 'Avance'], ['v', 'Vendido']].map(([k, t]) => `<button class="${r.vm === k ? 'on' : ''}" data-a="resVm" data-k="${k}">${t}</button>`).join('')}</div>`;
  const vend = (x, max) => {
    const F = x.V.filas, mx = r.vm === 'av' ? Math.max(...F.map(f => f.avance)) : Math.max(...F.map(f => f.vendido));
    return F.map(f => {
      const k = 'vv:' + f.vid;
      return `<div class="gf" data-a="resOp" data-k="${esc(k)}"><div class="row"><span class="med ch">${puesto(f.pos)}</span><span class="sp gn">${esc(titulo(f.nombre))}</span><b class="num">${r.vm === 'av' ? pctV(f.avance) : plataC(f.vendido)}</b>${flecha(k)}</div>${r.vm === 'av' ? filaAv({ av: f.avance, ideal: x.V.idealPct }, mx) : filaMag(f.vendido, mx, x.col)}
        ${abr(k) ? `<div class="dts">${dato('🎯 Objetivo', plata(f.objetivo))}${dato('🛒 Vendido', plata(f.vendido))}${dato('📉 Falta', plata(f.falta))}${dato('👉 Por día que queda', plata(f.idealDia))}${dato('🏆 Premio', plata(f.premio))}${dato('➕ Comisión', f.exced > 0 ? plata(f.exced) : 'Sin comisión')}</div><button class="lnk" data-a="resVend" data-v="${esc(f.vid)}">Ver todo de ${esc(titulo(f.nombre))} ›</button>` : ''}</div>`;
    }).join('') + x.V.extras.map(e => `<div class="gf ex"><div class="row"><span class="med ch">🏪</span><span class="sp">${esc(titulo(e.nombre))}</span><span class="num">${plataC(e.vendido)}</span></div></div>`).join('');
  };
  if (emp) {
    const mx = r.vm === 'av' ? Math.max(...Y.map(x => x.V.avance)) : Math.max(...Y.map(x => x.V.vendido));
    Y.forEach(x => {
      const k = 'vs:' + x.id;
      h += `<div class="gf" data-a="resOp" data-k="${esc(k)}"><div class="row"><b class="sp">${esc(x.n)}</b><b class="num">${r.vm === 'av' ? pctV(x.V.avance) : plataC(x.V.vendido)}</b>${flecha(k)}</div>${r.vm === 'av' ? filaAv({ av: x.V.avance, ideal: x.V.idealPct }, mx) : filaMag(x.V.vendido, mx, x.col)}
        <div class="small muted num" style="margin-top:4px">${r.vm === 'av' ? `${plataC(x.V.vendido)} de ${plataC(x.V.objetivo)}` : `Objetivo ${plataC(x.V.objetivo)}`}${x.V.diasT > 0 ? ` · día ${x.V.diasT} de ${x.V.diasM}` : ''}</div></div>${abr(k) ? `<div class="sub2">${vend(x)}</div>` : ''}`;
    });
  } else h += vend(Y[0]);
  return h + (r.vm === 'av' ? `<div class="small muted" style="margin-top:8px">┃ La línea marca el 100% del objetivo. 👆 Tocá para ver más.</div>` : `<div class="small muted" style="margin-top:8px">👆 Tocá para ver más.</div>`) + `</div>`;
}
function resCob(X, emp, P, avance) {
  const r = R(), Y = X.filter(x => x.C); if (!Y.length) return '';
  const T = Y.map(x => { const l = x.C.inds.filter(i => !i.info).map(i => ({ i, e: estInd(i, x.C), x })); return { x, l, n: e => l.filter(q => q.e === e).length }; });
  const tot = e => T.reduce((a, t) => a + t.n(e), 0), n = T.reduce((a, t) => a + t.l.length, 0);
  let h = `<div class="card"><h2 style="margin:0">🥤 Coberturas · indicadores cumplidos</h2>${P && P.mes > avance.mes ? `<div class="aviso inf" style="margin:8px 0 0">🗓️ Son las del cierre de ${esc(mesNombre(avance.mes))}: todavía no hay un avance de ${esc(mesNombre(P.mes))}.</div>` : ''}<div class="hero num">${fmtN(tot('ok'))}<span class="hs"> de ${fmtN(n)}</span></div>`;
  T.forEach(t => {
    h += `<div style="margin-top:12px"><div class="row" style="margin-bottom:5px"><b class="sp">${esc(t.x.n)}</b><span class="num small"><b>${t.n('ok')}</b> de ${t.l.length} · 🏪 ${fmtN(t.x.C.padron)}</span></div>
      <div class="ap">${['ok', 'cerca', 'mal'].filter(e => t.n(e)).map(e => `<button class="${e} ${r.est === e ? 'on' : ''}" style="flex:${t.n(e)}" data-a="resEst" data-e="${e}" title="${NEST[e][1]}">${t.n(e)}</button>`).join('')}</div></div>`;
  });
  h += `<div class="seg" style="margin-top:14px">${['cerca', 'mal', 'ok'].map(e => `<button class="${r.est === e ? 'on' : ''}" data-a="resEst" data-e="${e}">${NEST[e][0]} ${e === 'ok' ? 'Cumplidos' : e === 'cerca' ? 'Cerca' : 'Lejos'} (${tot(e)})</button>`).join('')}</div>`;
  const l = T.flatMap(t => t.l).filter(q => q.e === r.est).sort((a, b) => (a.i.obj - a.i.cub) - (b.i.obj - b.i.cub)), max = abr('ctodos') ? l.length : 6;
  if (!l.length) h += `<div class="small muted" style="padding:10px 2px">Ninguno en este grupo.</div>`;
  l.slice(0, max).forEach(q => {
    const k = 'ci:' + q.x.id + q.i.k, um = umbralSuc(q.x.C), f = q.e === 'ok' ? 0 : q.i.obj - q.i.cub;
    h += `<div class="gf" data-a="resOp" data-k="${esc(k)}"><div class="row"><span class="ico">${iconoInd(q.i.n)}</span><div class="sp" style="min-width:0"><b class="gn">${esc(q.i.n)}</b><div class="small muted num">${emp ? esc(q.x.n) + ' · ' : ''}${fmtN(q.i.cub)} de ${fmtN(q.i.obj)}${q.i.dada ? ' · dado por cumplido' : ''}</div></div>${pillFalta(f, um, '🟢 cumplido')}${flecha(k)}</div>
      ${abr(k) ? `<table class="tb vt" style="margin-top:8px"><tr><th>Vendedor</th><th class="r">Tiene</th><th class="r">Objetivo</th><th class="r">Falta</th></tr>${q.x.C.vendedores.map(v => { const z = (v.inds || []).find(w => w.k === q.i.k) || {}, o = Number(z.obj) || 0, c = Number(z.cub) || 0, g = Math.max(0, o - c), st = o > 0 ? estadoFalta(g, FALTA_VEND) : 'ok'; return `<tr><td>${esc(titulo(v.nombre))}</td><td class="r num">${fmtN(c)}</td><td class="r num">${fmtN(o)}</td><td class="r"><span class="fv ${st === 'ok' ? 'ok' : st === 'cerca' ? 'cerca' : 'mal'}">${st === 'ok' ? '✓' : fmtN(g)}</span></td></tr>`; }).join('')}</table>` : ''}</div>`;
  });
  if (l.length > 6) h += `<button class="lnk" data-a="resOp" data-k="ctodos">${abr('ctodos') ? 'Ver menos' : `Ver los ${l.length} ▾`}</button>`;
  if (emp && T.length > 1) {
    const nom = []; T.forEach(t => t.l.forEach(q => { if (!nom.includes(q.i.n)) nom.push(q.i.n); }));
    h += `<button class="btn chico sec blk" style="margin-top:10px" data-a="resOp" data-k="cmp">${abr('cmp') ? '▾ Ocultar la comparación' : '🔍 Comparar las sucursales indicador por indicador'}</button>`;
    if (abr('cmp')) h += `<table class="tb vt" style="margin-top:8px"><tr><th>Falta en…</th>${T.map(t => `<th class="r">${esc(t.x.n.replace('Zona Nueva', 'Z. Nueva').replace('San Martín', 'S. Martín').replace('Villa Ángela', 'V. Ángela'))}</th>`).join('')}</tr>${nom.map(m => `<tr><td>${iconoInd(m)} ${esc(m)}</td>${T.map(t => { const q = t.l.find(w => w.i.n === m); return `<td class="r">${q ? `<span class="fv ${q.e}">${q.e === 'ok' ? '✓' : fmtN(q.i.obj - q.i.cub)}</span>` : '<span class="muted">–</span>'}</td>`; }).join('')}</tr>`).join('')}</table>`;
  }
  return h + `</div>`;
}
function resPagos(X, emp, P, avance) {
  const Y = X.filter(x => x.C);
  if (!P || P.mes !== avance.mes) return `<div class="card"><h2>💰 Lo que se paga en premios</h2><div class="small muted">Aparece cuando las coberturas y las ventas publicadas son del mismo mes.</div></div>`;
  const G = Y.map(x => {
    const m = new Map(); x.C.vendedores.forEach(v => m.set(v.id, { n: titulo(v.nombre), c: Number(v.premio) || 0, v: 0 }));
    (x.V ? x.V.filas : []).forEach(f => { const q = m.get(f.vid) || { n: titulo(f.nombre), c: 0, v: 0 }; q.v = f.total; m.set(f.vid, q); });
    const l = [...m.values()].sort((a, b) => b.c + b.v - a.c - a.v); l.push({ n: 'Supervisor', sup: 1, c: Number(x.C.premioSup) || 0, v: x.U ? Number(x.U.total) || 0 : 0 });
    return { x, l, c: l.reduce((a, q) => a + q.c, 0), v: l.reduce((a, q) => a + q.v, 0) };
  });
  const c = G.reduce((a, g) => a + g.c, 0), v = G.reduce((a, g) => a + g.v, 0), sup = G.reduce((a, g) => a + g.l.filter(q => q.sup).reduce((b, q) => b + q.c + q.v, 0), 0), mx = Math.max(...G.map(g => g.c + g.v), 1);
  const barra2 = (a, b, m) => `<div class="gb"><i class="c1" style="width:${(a / m * 100).toFixed(1)}%"></i><i class="c2" style="left:calc(${(a / m * 100).toFixed(1)}% + 2px);width:calc(${(b / m * 100).toFixed(1)}% - 2px)"></i></div>`;
  const gente = g => { const m = Math.max(...g.l.map(q => q.c + q.v), 1); return g.l.map(q => `<div class="gf ex"><div class="row"><span class="sp gn">${q.sup ? '👔 <b>Supervisor</b>' : '🧑‍💼 ' + esc(q.n)}</span><b class="num">${plata(q.c + q.v)}</b></div>${barra2(q.c, q.v, m)}<div class="small muted num" style="margin-top:3px">🥤 ${plata(q.c)} · 💵 ${plata(q.v)}</div></div>`).join(''); };
  let h = `<div class="card"><h2 style="margin:0">💰 Lo que se paga en premios</h2><div class="hero num">${plata(c + v)}</div><div class="small muted">Vendedores ${plata(c + v - sup)} · ${emp ? 'Supervisores' : 'Supervisor'} ${plata(sup)}</div>
    <div class="leg"><span><i class="c1"></i>Coberturas <b class="num">${plata(c)}</b></span><span><i class="c2"></i>Ventas <b class="num">${plata(v)}</b></span></div>`;
  if (emp) G.forEach(g => { const k = 'pg:' + g.x.id; h += `<div class="gf" data-a="resOp" data-k="${esc(k)}"><div class="row"><b class="sp">${esc(g.x.n)}</b><b class="num">${plata(g.c + g.v)}</b>${flecha(k)}</div>${barra2(g.c, g.v, mx)}</div>${abr(k) ? `<div class="sub2">${gente(g)}</div>` : ''}`; });
  else h += abr('pgente') ? gente(G[0]) + `<button class="lnk" data-a="resOp" data-k="pgente">Ocultar</button>` : `<div class="gf ex">${barra2(c, v, c + v || 1)}</div><button class="lnk" data-a="resOp" data-k="pgente">Ver cuánto cobra cada uno ▾</button>`;
  return h + `<div class="small muted" style="margin-top:8px">Es lo que van cobrando con lo publicado hasta hoy.${emp ? ' El supervisor de Villa Ángela también cobra lo de la Zona Nueva.' : ''}</div></div>`;
}
function resMeses(L, X, emp) {
  const r = R(), met = r.mm || 'ven', H = X.map(x => ({ x, l: verCol('histSuc/' + x.id + '/m') })); if (H.some(q => q.l === undefined)) return `<div class="card">${cargando('Buscando los meses…')}</div>`;
  const ms = [...new Set(H.flatMap(q => q.l.map(d => d.id)))].sort().slice(-12); if (!ms.length) return '';
  const suma = (l, f) => l.reduce((a, q) => a + (Number(f(q)) || 0), 0), act = [(S.docs['publico/avance'] || {}).mes || '', (S.docs['publico/ventas'] || {}).mes || ''].sort().pop();
  const B = ms.map(m => ({ m, p: H.map(q => { const d = q.l.find(z => z.id === m), v = d && d.data.ven, c = d && d.data.cob, hay = v && c && v.sup && v.sup.total != null && (v.filas || []).every(f => f.total != null);
    return { x: q.x, v, c, ps: hay ? c.premioSup + v.sup.total : null, pv: hay ? suma(c.vendedores || [], w => w.premio) + suma(v.filas || [], f => f.total) : null }; }) }));
  let D;
  if (met === 'ven') D = B.filter(d => d.p.some(q => q.v && q.v.vendido > 0)).map(d => { const con = d.p.filter(q => q.v && q.v.objetivo > 0), t = suma(d.p, q => q.v && q.v.vendido); return { ...d, t, o: suma(con, q => q.v.objetivo), vo: suma(con, q => q.v.vendido), lab: plataC(t), seg: d.p.map(q => [q.x.col, (q.v && q.v.vendido) || 0]) }; });
  else if (met === 'cob') D = B.filter(d => d.p.some(q => q.c)).map(d => { const t = suma(d.p, q => q.c && q.c.cumplidos), o = suma(d.p, q => q.c && q.c.totalInd); return { ...d, t, o, lab: t + '/' + o, seg: d.p.map(q => [q.x.col, (q.c && q.c.cumplidos) || 0]) }; });
  else D = B.filter(d => d.p.some(q => q.ps != null) && d.p.every(q => q.ps != null || (!q.v && !q.c))).map(d => { const t = suma(d.p, q => q.ps) + suma(d.p, q => q.pv); return { ...d, t, o: 0, lab: plataC(t), seg: d.p.map(q => [q.x.col, (q.ps || 0) + (q.pv || 0)]) }; });
  const que = met === 'ven' ? 'ventas' : met === 'cob' ? 'coberturas' : 'premios';
  let h = `<div class="card"><h2 style="margin:0">📈 Mes a mes</h2>${segMet(met, 'resMm')}`;
  if (!D.length) return h + `<div class="small muted" style="margin:14px 2px 4px">Todavía no hay meses guardados de ${que}.</div></div>`;
  const sel = D.find(d => d.m === r.mes) || D[D.length - 1], ant = D[D.indexOf(sel) - 1], cur = enCurso(sel.m, act), up = ant && sel.t >= ant.t ? 'ok' : cur ? '' : 'mal';
  h += `${emp ? `<div class="leg">${L.map(x => `<span><i class="${x.col}"></i>${esc(x.n)}</span>`).join('')}</div>` : ''}${colsMes(D, sel, act, 'res' + r.suc + met, 'resMes')}
    <div class="small muted" style="margin:2px 0 10px">${met === 'ven' ? '━ Objetivo del mes. ' : met === 'cob' ? '━ Total de indicadores. ' : ''}${D.length > 1 ? '👆 Tocá una columna.' : ''}</div>
    <div class="det2"><b>${esc(mayus(mesNombre(sel.m)))}</b>${cur ? ' <span class="pill inf">en curso</span>' : ''}<div class="dts sb" style="margin-top:8px">`;
  const fila = (q, a) => `<tr><td>${esc(q.x.n)}</td>${a.map(t => `<td class="r num">${t}</td>`).join('')}</tr>`, tabla = (c, f) => `<table class="tb vt" style="margin-top:8px"><tr><th>Sucursal</th>${c.map(t => `<th class="r">${t}</th>`).join('')}</tr>${f}</table>`, P = sel.p.filter(q => q.v || q.c);
  const deAnt = q => ant && ant.p.find(z => z.x === q.x), col = ant ? ['Contra ' + mesSolo(ant.m).slice(0, 3)] : [];
  if (met === 'ven') {
    h += dato('🛒 Vendido', plata(sel.t)) + dato('🎯 Objetivo', sel.o > 0 ? plata(sel.o) : 'Sin dato') + dato('📈 Avance', sel.o > 0 ? pctV(sel.vo / sel.o) : '–') + contra(ant, ant && dif(sel.t, ant.t), up) + `</div>`;
    if (emp) h += tabla(['Vendido', 'Avance'].concat(col), P.filter(q => q.v).map(q => { const z = deAnt(q); return fila(q, [plataC(q.v.vendido), q.v.objetivo > 0 ? pctV(q.v.vendido / q.v.objetivo) : '–'].concat(ant ? [z && z.v ? dif(q.v.vendido, z.v.vendido) : '–'] : [])); }).join(''));
    const sin = sel.p.filter(q => q.v && !(q.v.objetivo > 0)).map(q => q.x.n); if (sin.length) h += `<div class="small muted" style="margin-top:6px">${esc(sin.join(', '))} no tenía objetivo ese mes: su venta está en lo vendido, pero no en el avance.</div>`;
  } else if (met === 'cob') {
    h += dato('✅ Cumplidos', sel.t + ' de ' + sel.o) + contra(ant, ant && mas(sel.t - ant.t), up) + `</div>`;
    if (emp) h += tabla(['Cumplidos'].concat(col), P.filter(q => q.c).map(q => { const z = deAnt(q); return fila(q, [q.c.cumplidos + ' de ' + q.c.totalInd].concat(ant ? [z && z.c ? mas(q.c.cumplidos - z.c.cumplidos) : '–'] : [])); }).join(''));
  } else {
    h += dato('🧑‍💼 Vendedores', plata(suma(sel.p, q => q.pv))) + dato(emp ? '👔 Supervisores' : '👔 Supervisor', plata(suma(sel.p, q => q.ps))) + dato('💰 Total', plata(sel.t), 'ok') + contra(ant, ant && (sel.t >= ant.t ? '+' : '−') + plata(Math.abs(sel.t - ant.t))) + `</div>`;
    if (emp) h += tabla(['Vendedores', 'Supervisor'], P.filter(q => q.ps != null).map(q => `<tr><td>${esc(q.x.n)}<div class="small muted num">Total ${plata(q.pv + q.ps)}</div></td><td class="r num">${plata(q.pv)}</td><td class="r num">${plata(q.ps)}</td></tr>`).join(''));
  }
  if (cur && ant) h += `<div class="small muted" style="margin-top:8px">⏳ ${mayus(mesSolo(sel.m))} todavía no terminó: la comparación se completa al cierre.</div>`;
  return h + `</div>${unSolo(D, que)}</div>`;
}
function resActividad(X, avance) {
  const k = 'act', hoy = hoyISO(); let h = `<div class="card"><div class="row" data-a="resOp" data-k="${k}" style="cursor:pointer"><h2 class="sp" style="margin:0">👣 Qué marcaron hoy en la app</h2>${flecha(k)}</div>`;
  if (!abr(k)) return h + `<div class="small muted" style="margin-top:4px">Visitas y ventas marcadas por cada vendedor. Tocá para ver.</div></div>`;
  const vs = X.filter(x => x.C).flatMap(x => x.C.vendedores.map(v => ({ x, v, M: ver('marcas/' + avance.mes + '/v/' + v.id) })));
  if (vs.some(q => q.M === undefined)) return h + cargando() + `</div>`;
  const F = vs.map(q => { const M = q.M || {}; let t = 0; Object.values(M.ventas || {}).forEach(o => Object.values(o || {}).forEach(d => { if (d === hoy) t++; })); return { q, vis: Object.values(M.visitas || {}).filter(d => d === hoy).length, t, uso: !!(M.visitas || M.ventas) }; }).sort((a, b) => b.vis - a.vis || b.t - a.t);
  const mx = Math.max(1, ...F.map(f => f.vis)), usa = F.filter(f => f.vis || f.t), no = F.filter(f => !f.vis && !f.t);
  h += `<div class="dts sb" style="margin:10px 0">${dato('👣 Visitas de hoy', fmtN(F.reduce((a, f) => a + f.vis, 0)))}${dato('🛒 Ventas marcadas hoy', fmtN(F.reduce((a, f) => a + f.t, 0)))}</div>`;
  usa.forEach(f => { h += `<div class="gf ex"><div class="row"><span class="sp gn">🧑‍💼 ${esc(titulo(f.q.v.nombre))}</span><span class="num small"><b>${pl(f.vis, 'visita', 'visitas')}</b> · ${pl(f.t, 'venta', 'ventas')}</span></div>${filaMag(f.vis, mx, f.q.x.col)}</div>`; });
  if (no.length) h += `<div class="small muted" style="margin-top:10px">Sin marcas hoy: ${esc(no.map(f => titulo(f.q.v.nombre)).join(', '))}.</div>`;
  return h + `</div>`;
}
function adminPublicar(avance, idx) {
  const V = ver('publico/ventas'), enl = ver('admin/enlaces');
  let h = `<div class="card"><h2>Publicar</h2>
    <p class="small muted" style="margin:0 0 12px">1) Tocá <b>Exportar para la app</b> en <b>Control de Coberturas</b> (Cargar datos) y en <b>Objetivos de Ventas</b> (Cargar ventas).<br>2) Elegí acá los archivos: podés subir los dos juntos o uno solo.<br>3) Revisá y tocá <b>Publicar</b>: todos lo ven al instante.</p>
    <button class="btn blk sec" data-a="elegirPub">📄 Elegir archivos</button>`;
  const P = S.ui.pub;
  if (P && P.err) h += `<div class="err">${esc(P.err)}</div>`;
  const caja = x => `<div class="card" style="background:var(--suave);box-shadow:none;margin:12px 0 0">${x}</div>`, av = (t, c = '') => `<div class="aviso ${c}" style="margin:10px 0 0">${t}</div>`;
  if (P && P.d) {
    const d = P.d, nCli = d.vendedores.reduce((n, v) => n + (v.clientes || []).length, 0), sh = avance && d.mes < avance.mes;
    h += caja(`<b>🥤 Coberturas al ${fDMA(d.fecha)}</b> · ${esc(mesNombre(d.mes))}
      <div class="small muted" style="margin-top:4px">${d.sucursales.length} sucursales · ${d.vendedores.length} vendedores · ${fmtN(nCli)} clientes${d.generado ? ' · armado el ' + fHora(d.generado) : ''}</div>
      ${d.sucursales.map(s => `<div class="small" style="margin-top:6px">• ${esc(nombreSuc(s.id, s))}: ${s.cumplidos}/${s.totalInd} cumplidos</div>`).join('')}
      ${sh ? av(`Es de un mes anterior: se guarda <b>solo en el historial</b> de ${esc(mesNombre(d.mes))}. Lo que ven hoy no cambia.`, 'inf') : ''}
      ${!sh && avance && avance.fecha === d.fecha ? av(`Ya hay publicado un avance al ${fDM(d.fecha)}: si publicás, lo reemplaza.`) : ''}
      ${!sh && avance && d.fecha < avance.fecha ? av(`Ojo: este avance (${fDM(d.fecha)}) es <b>más viejo</b> que el publicado (${fDM(avance.fecha)}).`) : ''}
      ${avance && d.mes > avance.mes ? av(`Arranca ${esc(mesNombre(d.mes))}: las marcas "a confirmar" empiezan de cero y ${esc(mesNombre(avance.mes))} queda en el historial como lo publicaste por última vez (al ${fDM(avance.fecha)}).`, 'inf') : ''}`);
  }
  if (P && P.v) {
    const d = P.v, sh = V && d.mes < V.mes, cero = d.sucursales.every(s => !(s.vendido > 0)), ix = P.d && !(avance && P.d.mes < avance.mes) ? P.d : idx, falt = sinEnlace(d, ix, P.enl || enl);
    h += caja(`<b>💵 Ventas · ${esc(d.periodo)}</b>${d.hasta ? ' · facturado hasta el ' + fDM(d.hasta) : ''}
      ${d.sucursales.map(s => `<div class="small" style="margin-top:6px">• ${esc(nombreSuc(sucVId(s.k, ix)))}: objetivo ${plata(s.objetivo)} · ${cero ? s.filas.length + ' vendedores' : 'avance ' + pctV(s.avance) + ' · día ' + s.diasT + ' de ' + s.diasM}</div>`).join('')}
      ${cero ? av('🎯 Las ventas están en cero: se publican los <b>objetivos del mes</b> para que cada uno vea el suyo desde el primer día.', 'inf') : ''}
      ${sh ? av(`Es de un mes anterior: se guarda <b>solo en el historial</b> de ${esc(mesNombre(d.mes))}.`, 'inf') : ''}
      ${V && d.mes > V.mes ? av(`Arranca ${esc(mesNombre(d.mes))}: ${esc(mesNombre(V.mes))} queda en el historial como lo publicaste por última vez${V.hasta ? ' (hasta el ' + fDM(V.hasta) + ')' : ''}.`, 'inf') : ''}
      ${!sh && V && d.mes === V.mes && d.hasta && V.hasta && d.hasta < V.hasta ? av(`Ojo: tiene ventas hasta el ${fDM(d.hasta)} y lo publicado llega al ${fDM(V.hasta)}.`) : ''}
      ${falt.length ? av(`<b>No encontré a ${falt.length === 1 ? 'este vendedor' : 'estos vendedores'} en Coberturas.</b> Elegí quién es para que vea lo suyo:${falt.map(f => `<label class="lb" for="en_${esc(f.key)}">${esc(titulo(f.nombre))}</label><select class="tx" id="en_${esc(f.key)}" data-enl="${esc(f.key)}"><option value="">No está en Coberturas</option>${f.vs.map(v => `<option value="${esc(v.id)}">${esc(titulo(v.nombre))}</option>`).join('')}</select>`).join('')}`) : ''}`);
  }
  if (P && (P.d || P.v)) h += `<button class="btn blk" style="margin-top:12px" data-a="publicar" ${P.busy ? 'disabled' : ''}>${P.busy ? 'Publicando…' : 'Publicar para todos'}</button>`;
  h += `</div>`;
  if (avance || V) h += `<div class="card"><b>Publicado ahora</b><div style="margin-top:6px">🥤 Coberturas: ${avance ? `al ${fDMA(avance.fecha)}` : 'nada todavía'}</div><div>💵 Ventas: ${V ? esc(V.periodo) + (V.hasta ? ' · hasta el ' + fDM(V.hasta) : ' · objetivos del mes') : 'nada todavía'}</div></div>`;
  const iv = ver('admin/indiceVentas'), hist = ((idx && idx.historial) || []).map(x => ({ t: '🥤 Coberturas al ' + fDM(x.fecha), p: x.publicado })).concat(((iv && iv.historial) || []).map(x => ({ t: '💵 Ventas ' + mesNombre(x.mes) + (x.hasta ? ' al ' + fDM(x.hasta) : ''), p: x.publicado }))).sort((a, b) => String(b.p).localeCompare(String(a.p)));
  if (hist.length) h += `<h3>Últimas publicaciones</h3><div class="card pl"><table class="tb">${hist.slice(0, 12).map(x => `<tr><td>${esc(x.t)}</td><td class="r small muted">${fHora(x.p)}</td></tr>`).join('')}</table></div>`;
  return h;
}
function adminUsuarios(idx) {
  const us = verCol('usuarios'), sol = verCol('solicitudes');
  let h = `<button class="btn blk" data-a="nuevoUsr">＋ Agregar usuario</button>`;
  if (sol && sol.length) {
    h += `<h3>Pedidos de acceso (${sol.length})</h3><div class="card pl"><table class="tb">${sol.map(s => `<tr><td><b>${esc(s.data.nombre || s.data.email)}</b><div class="small muted">${esc(s.data.email)}</div></td><td class="r"><button class="btn chico" data-a="habilitar" data-u="${esc(s.id)}">Habilitar</button></td></tr>`).join('')}</table></div>`;
  }
  if (us === undefined) return h + cargando();
  const lista = (us || []).slice().sort((a, b) => (a.data.rol || '').localeCompare(b.data.rol || '') || String(a.data.nombre || '').localeCompare(String(b.data.nombre || '')));
  const vendN = id => { const v = (idx && idx.vendedores || []).find(x => x.id === id); return v ? titulo(v.nombre) + ' · ' + nombreSuc(v.sucursal) : (id || '—'); };
  const sucN = id => { const s = (idx && idx.sucursales || []).find(x => x.id === id); return s ? nombreSuc(s.id, s) : id; };
  h += `<h3>Usuarios (${lista.length})</h3>`;
  if (!lista.length) h += `<div class="card">${vacio('👤', 'Todavía no agregaste usuarios')}</div>`;
  else h += `<div class="card pl"><table class="tb">${lista.map(u => {
    const d = u.data; const asig = d.rol === 'vendedor' ? vendN(d.vendedor) : d.rol === 'supervisor' ? (d.sucursales || []).map(sucN).join(', ') : 'Todo';
    return `<tr class="tap" data-a="editarUsr" data-u="${esc(u.id)}" style="cursor:pointer${d.activo ? '' : ';opacity:.5'}"><td><b>${esc(d.nombre || d.email)}</b><div class="small muted">${esc(d.email)}</div><div class="small">${esc(ROLES[d.rol] || d.rol)} · ${esc(asig)}${d.activo ? '' : ' · <b>sin acceso</b>'}</div></td><td class="r muted">›</td></tr>`;
  }).join('')}</table></div>`;
  const conCuenta = new Set(lista.filter(u => u.data.rol === 'vendedor').map(u => u.data.vendedor));
  const falta = (idx && idx.vendedores || []).filter(v => !conCuenta.has(v.id));
  if (falta.length) h += `<h3>Vendedores sin acceso (${falta.length})</h3><div class="card pl"><table class="tb">${falta.map(v => `<tr><td>${esc(titulo(v.nombre))}<div class="small muted">${esc(nombreSuc(v.sucursal))}</div></td><td class="r"><button class="btn chico sec" data-a="nuevoUsr" data-v="${esc(v.id)}">Dar acceso</button></td></tr>`).join('')}</table></div>`;
  return h;
}
function claveNueva() { const a = 'abcdefghjkmnpqrstuvwxyz', n = '23456789'; let s = ''; for (let i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)]; for (let i = 0; i < 4; i++) s += n[Math.floor(Math.random() * n.length)]; return s; }
function hojaUsuario() {
  const F = S.form, idx = S.docs['admin/indice'] || {};
  const sucs = idx.sucursales || [], vends = idx.vendedores || [];
  const nuevo = F.modo === 'nuevo';
  let h = `<h2>${nuevo ? 'Nuevo usuario' : F.modo === 'habilitar' ? 'Habilitar acceso' : 'Editar usuario'}</h2>
    <label class="lb">Rol</label><div class="chips">${['vendedor', 'supervisor', 'admin'].map(r => `<button class="chip ${F.rol === r ? 'on' : ''}" data-a="fRol" data-r="${r}">${ROLES[r]}</button>`).join('')}</div>`;
  if (F.rol === 'vendedor') h += `<label class="lb" for="fv">¿Qué vendedor es?</label><select class="tx" id="fv" data-f="vendedor"><option value="">Elegí…</option>${sucs.map(s => `<optgroup label="${esc(nombreSuc(s.id, s))}">${vends.filter(v => v.sucursal === s.id).map(v => `<option value="${esc(v.id)}" ${F.vendedor === v.id ? 'selected' : ''}>${esc(titulo(v.nombre))}</option>`).join('')}</optgroup>`).join('')}</select>`;
  if (F.rol === 'supervisor') h += `<label class="lb">Sucursales que ve</label>${sucs.filter(s => !s.zona).map(s => `<label class="cbx"><input type="checkbox" data-fs="${esc(s.id)}" ${(F.sucursales || []).includes(s.id) ? 'checked' : ''}>${esc(nombreSuc(s.id, s))}${zonasDe(idx, s).length > 1 ? ' <span class="small muted">(con la Zona Nueva)</span>' : ''}</label>`).join('')}`;
  if (F.rol === 'admin') h += `<p class="small muted">Ve y modifica todo, igual que vos.</p>`;
  h += `<label class="lb" for="fn">Nombre</label><input class="tx" id="fn" data-f="nombre" value="${esc(F.nombre)}">
    <label class="lb" for="fe">Mail</label><input class="tx" id="fe" type="email" inputmode="email" data-f="email" value="${esc(F.email)}" ${nuevo ? '' : 'disabled'}>`;
  if (nuevo) h += `<label class="lb" for="fc">Clave inicial</label><input class="tx" id="fc" data-f="clave" value="${esc(F.clave)}"><div class="small muted" style="margin-top:4px">Se la mandás junto con el link. Después la puede cambiar desde el menú.</div>`;
  if (F.err) h += `<div class="err">${esc(F.err)}</div>`;
  h += `<button class="btn blk" style="margin-top:16px" data-a="guardarUsr" ${F.busy ? 'disabled' : ''}>${F.busy ? 'Guardando…' : nuevo ? 'Crear acceso' : 'Guardar'}</button>`;
  if (F.modo === 'editar') h += `<div class="row" style="margin-top:8px;justify-content:space-between"><button class="lnk" data-a="resetUsr">Mandarle mail para cambiar la clave</button><button class="lnk" style="color:var(--mal)" data-a="pausarUsr">${F.activo ? 'Quitar acceso' : 'Devolver acceso'}</button></div>`;
  h += `<button class="btn sec blk" style="margin-top:10px" data-a="cerrarHoja">Cancelar</button>`;
  return h;
}
function mensajeAcceso(nombre, email, clave) {
  const url = location.origin + location.pathname.replace(/index\.html$/, '');
  return `Hola ${nombrePila(nombre) || ''}! Ya tenés acceso a la app de Coberturas de ACTION.\n\n1) Abrí este link en el celular: ${url}\n2) Entrá con:\n   Mail: ${email}\n   Clave: ${clave}\n3) Instalala: en Android tocá "Instalar" (o el menú ⋮ › Agregar a la pantalla principal). En iPhone, desde Safari: Compartir › Agregar a inicio.\n\nAhí vas a ver tus clientes por ruta, lo que le falta a cada uno y tu avance.`;
}

/* ============================ menú y "ver como" ============================ */
function hojaMenu() {
  const admin = esAdmin(); const p = S.docs['usuarios/' + (S.user && S.user.uid)];
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  return `<h2>${esc(p && p.nombre || S.user.email)}</h2><div class="small muted" style="margin:-8px 0 8px">${esc(S.user.email)} · ${admin ? 'Administración' : esc(ROLES[p && p.rol] || '')}</div>
    ${admin ? `<button class="op" data-a="verComoMenu"><span class="ic">👁</span>Ver como un vendedor o supervisor…</button>` : ''}
    ${admin && S.verComo ? `<button class="op" data-a="salirVerComo"><span class="ic">↩️</span>Volver a administración</button>` : ''}
    ${admin && S.verComo && S.verComo.tipo === 'vend' ? `<button class="op" data-a="borrarPrueba"><span class="ic">🧹</span>Borrar mis marcas de prueba</button>` : ''}
    ${standalone ? '' : `<button class="op" data-a="instalar"><span class="ic">📲</span>Instalar la app en este celular</button>`}
    ${S.docs['publico/avance'] ? `<button class="op" data-a="pdfMenu"><span class="ic">📄</span>Descargar o compartir PDF</button>` : ''}
    <button class="op" data-a="guia"><span class="ic">❓</span>Cómo se usa la app</button>
    <button class="op" data-a="recargar"><span class="ic">🔄</span>Actualizar</button>
    <button class="op" data-a="miClave"><span class="ic">🔑</span>Cambiar mi clave</button>
    <button class="op" data-a="salir"><span class="ic">🚪</span>Salir</button>
    <div class="small muted" style="text-align:center;margin-top:12px">Coberturas ACTION · versión ${esc(VERSION_APP)}</div>`;
}
function zonasDe(idx, s) { // el supervisor de Villa Ángela también ve la Zona Nueva (es parte de esa sucursal)
  const l = [s.id]; if (String(s.id).includes('villa_angela')) (idx.sucursales || []).filter(z => z.zona).forEach(z => l.push(z.id)); return l;
}
function hojaVerComo() {
  const idx = S.docs['admin/indice'];
  if (!idx) return `<h2>Ver como…</h2>${vacio('🗓️', 'Primero publicá un avance')}`;
  let h = `<h2>Ver como…</h2><p class="small muted" style="margin-top:-6px">Ves la app igual que esa persona. Si marcás algo como vendedor, queda como prueba: no lo ve nadie más.</p>`;
  idx.sucursales.filter(s => !s.zona).forEach(s => {
    const l = zonasDe(idx, s);
    h += `<button class="op" data-a="verComo" data-t="suc" data-i="${esc(s.id)}" data-l="${esc(l.join(','))}" data-n="Supervisor de ${esc(nombreSuc(s.id, s))}"><span class="ic">🏢</span>Supervisor de ${esc(nombreSuc(s.id, s))}${l.length > 1 ? ' (zona vieja y nueva)' : ''}</button>`;
  });
  idx.sucursales.forEach(s => {
    h += `<h3>${esc(nombreSuc(s.id, s))}</h3>`;
    idx.vendedores.filter(v => v.sucursal === s.id).forEach(v => { h += `<button class="op" data-a="verComo" data-t="vend" data-i="${esc(v.id)}" data-n="${esc(titulo(v.nombre))}"><span class="ic">🧑‍💼</span>${esc(titulo(v.nombre))}</button>`; });
  });
  return h;
}
/* ============================ PDF ============================ */
function pdfOp(ic, t, d, tipo, que, id, dia) {
  return `<button class="op" data-a="pdfHacer" data-t="${tipo}" data-q="${que}" data-i="${esc(id)}" ${dia != null ? `data-d="${dia}"` : ''}><span class="ic">${ic}</span><span><b>${esc(t)}</b><br><span class="small muted">${esc(d)}</span></span></button>`;
}
function hojaPdf() {
  const P = S.pdf || {}, sc = pantallaActual();
  if (P.estado === 'armando') return `<h2>📄 Armando el PDF…</h2>${`<div class="vacio"><div class="rueda"></div>${esc(P.nombre || '')}</div>`}`;
  if (P.estado === 'listo') {
    const comp = navigator.canShare && (() => { try { return navigator.canShare({ files: [P.file] }); } catch (_) { return false; } })();
    return `<h2>✅ Tu PDF está listo</h2><div class="mensaje">📄 ${esc(P.nombre)}<div class="small muted">${P.file.size > 1048576 ? (P.file.size / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.ceil(P.file.size / 1024) + ' KB'}</div></div>
      ${comp ? `<button class="btn blk" style="margin-top:12px;background:#1B8A48" data-a="pdfCompartir">📤 Mandar por WhatsApp o compartir</button>` : ''}
      <a class="btn blk ${comp ? 'sec' : ''}" style="margin-top:8px;text-align:center;text-decoration:none" href="${P.url}" download="${esc(P.nombre)}">⬇️ Descargar</a>
      <button class="btn sec blk" style="margin-top:8px" data-a="pdfMenu">Hacer otro PDF</button><button class="btn sec blk" style="margin-top:8px" data-a="cerrarHoja">Cerrar</button>`;
  }
  let h = `<h2>📄 ¿Qué PDF querés?</h2>${P.err ? `<div class="err" style="margin:0 0 10px">${esc(P.err)}</div>` : ''}`;
  if (sc.tipo === 'vend') {
    const V = S.docs['vendedores/' + sc.id], mio = sc.modo !== 'lectura';
    if (S.docs['publico/ventas']) h += `<h3>💵 Ventas</h3>` + pdfOp('🏅', 'Avance de ventas', 'La tabla con todos los vendedores', 'vend', 'ventas', sc.id) + pdfOp('🎯', mio ? 'Mi objetivo del mes' : 'Su objetivo del mes', 'La ficha con el objetivo y lo que se cobra', 'vend', 'ficha', sc.id) + `<h3>🥤 Coberturas</h3>`;
    h += pdfOp('🏆', mio ? 'Mi avance' : 'Su avance', 'Todos los indicadores: objetivo, cuánto falta y premio', 'vend', 'avance', sc.id);
    h += pdfOp('📋', mio ? 'Mi matriz completa' : 'Su matriz completa', 'Todos los clientes por ruta, con lo que le falta a cada uno', 'vend', 'matriz', sc.id);
    const dias = [...new Set((V && V.grupos || []).flatMap(g => g.cod ? g.dias || [] : []))].sort();
    if (dias.length) h += `<h3>📅 Matriz de un solo día</h3><div class="chips" style="flex-wrap:wrap">${dias.map(d => `<button class="chip" data-a="pdfHacer" data-t="vend" data-q="matriz" data-i="${esc(sc.id)}" data-d="${d}">${d === diaHoy() ? 'Hoy · ' : ''}${DIAS[d][1]}</button>`).join('')}</div>`;
  } else {
    const ids = sc.tipo === 'suc' ? (sc.lista && sc.lista.length ? sc.lista : [sc.id]) : ((S.docs['admin/indice'] || {}).sucursales || []).map(s => s.id);
    ids.forEach(id => {
      h += `<h3>${String(id).startsWith('zn_') ? '🆕' : '🏢'} ${esc(nombreZona(id, sc.lista))}</h3>`;
      if (S.docs['publico/ventas']) h += pdfOp('💵', 'Avance de ventas', 'Todos los vendedores y el supervisor', 'suc', 'ventas', id) + pdfOp('🎯', 'Objetivos del mes', 'Una ficha por vendedor', 'suc', 'ficha', id);
      h += pdfOp('🏆', 'Avance de coberturas', 'El total y una hoja por vendedor', 'suc', 'avance', id);
      h += pdfOp('📋', 'Matriz de todos los vendedores', 'Los clientes de cada uno por ruta', 'suc', 'matriz', id);
    });
    h += `<p class="small muted">👆 Para el PDF de un solo vendedor, entrá al vendedor y tocá 📄 PDF.</p>`;
  }
  return h + `<button class="btn sec blk" style="margin-top:12px" data-a="cerrarHoja">Cancelar</button>`;
}
async function armarPdf(d) {
  const avance = S.docs['publico/avance'], dia = d.d != null ? +d.d : null;
  const PDF = await import('./pdf.js');
  let suc = null, vends, sucId;
  const arch = (b, n) => new File([b], (n + '.pdf').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .-]/g, '').replace(/\s+/g, ' '), { type: 'application/pdf' });
  if (d.q === 'ventas' || d.q === 'ficha') {
    const sid = d.t === 'suc' ? d.i : sucDe(d.i), P = await api.leer('publico/ventas'), D = await api.leer('ventas/' + sid); if (!P || !D) throw new Error('todavía no hay ventas publicadas');
    const nom = nombreSuc(sid);
    if (d.q === 'ventas') {
      const U = d.t === 'suc' ? await api.leer('ventasSup/' + sid) : null, otra = d.t === 'suc' && sid !== SUC_VENTAS.sm ? (sid === SUC_VENTAS.va ? SUC_VENTAS.zn : SUC_VENTAS.va) : null;
      const U2 = otra ? await api.leer('ventasSup/' + otra).catch(() => null) : null;
      return arch(await PDF.pdfVentas({ D, P, nom, sup: U, otro: U2, vid: d.t === 'vend' ? d.i : null, zona: sid === SUC_VENTAS.zn }), `Ventas ${nom} ${P.periodo}${P.hasta ? ' al ' + fDMA(P.hasta).replace(/\//g, '-') : ''}`);
    }
    const fs = (await Promise.all(d.t === 'vend' ? [api.leer('fichas/' + d.i)] : D.filas.map(f => api.leer('fichas/' + f.vid)))).filter(f => f && f.mes === P.mes).sort((a, b) => a.pos - b.pos);
    if (!fs.length) throw new Error('todavía no está cargado el objetivo del mes');
    return arch(await PDF.pdfFichas({ fichas: fs.map(f => Object.assign({}, f, { nombre: titulo(f.nombre) })), nom }), `Objetivo ${P.periodo} ${d.t === 'vend' ? titulo(fs[0].nombre) : nom}`);
  }
  if (d.t === 'suc') {
    suc = await api.leer('sucursales/' + d.i); if (!suc) throw new Error('esa sucursal no está en el último avance');
    vends = await Promise.all(suc.vendedores.map(v => api.leer('vendedores/' + v.id))); sucId = d.i;
    if (vends.some(v => !v)) throw new Error('falta la cartera de un vendedor. Probá de nuevo');
  } else { const v = await api.leer('vendedores/' + d.i); if (!v) throw new Error('esa cartera no está en el último avance'); vends = [v]; sucId = v.sucursal; }
  vends = vends.map(v => Object.assign({}, v, { nombre: titulo(v.nombre) }));
  const sucNombre = nombreSuc(sucId, suc), quien = suc ? sucNombre + (d.q === 'matriz' ? ' todos los vendedores' : '') : vends[0].nombre;
  const blob = d.q === 'avance' ? await PDF.pdfAvance({ suc, sucNombre, vends, avance, umbralSuc: suc ? umbralSuc(suc) : 0, umbralVend: FALTA_VEND })
    : await PDF.pdfMatriz({ sucNombre, vends, avance, dia });
  if (!blob) throw new Error('no hay clientes para ese día');
  const nombre = `${d.q === 'avance' ? 'Avance' : 'Matriz'} ${quien}${dia != null ? ' ' + DIAS[dia][1] : ''} al ${fDMA(avance.fecha).replace(/\//g, '-')}.pdf`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w .-]/g, '').replace(/\s+/g, ' ');
  return new File([blob], nombre, { type: 'application/pdf' });
}
function hojaGuia(rol, varias) {
  const pasos = rol === 'supervisor' ? [
    ['🥤💵', 'Coberturas y Ventas', 'Los botones de arriba cambian entre coberturas, ventas y el historial de los meses anteriores.'],
    varias ? ['🏠🆕', 'Elegí la zona', 'Arriba de todo elegís qué mirar: zona vieja o zona nueva. Cada una muestra sus indicadores, sus vendedores y lo que cobrás ahí.'] : null,
    ['🏢', 'Indicadores', 'Cada indicador tiene su semáforo: 🟢 cumplido · 🟡 falta poco · 🔴 falta más.'],
    ['👆', 'Cada vendedor', 'Tocá un indicador y ves cuánto tiene, el objetivo y cuánto le falta a cada vendedor.'],
    ['👥', 'Vendedores', 'En «Vendedores» ves el avance y el premio de cada uno. Tocá uno para ver sus clientes.'],
    ['💵', 'Ventas', 'El avance de la sucursal, los vendedores en orden, el objetivo de cada uno y los totales que cobra cada uno sumando coberturas y ventas.'],
    ['⏳', 'A confirmar', 'Lo que los vendedores marcan como vendido. Cuando aparece en la venta, pasa a ✅ facturado.'],
    ['📄', 'PDF', 'Tocá «PDF» arriba a la derecha para descargar o mandar por WhatsApp el avance o la matriz.']
  ] : [
    ['🥤💵', 'Coberturas y Ventas', 'Arriba elegís qué mirar: tus coberturas, tus ventas o los meses anteriores.'],
    ['📅', 'Mi día', 'Te muestra los clientes de tus rutas de hoy. Arriba podés elegir otro día.'],
    ['👆', 'Tocá un cliente', 'Vas a ver lo que le falta vender 🛒 y lo que ya tiene ✅.'],
    ['✅', '¿Le vendiste?', 'Tocá «Lo vendí». Queda ⏳ a confirmar hasta que aparezca en la venta.'],
    ['👣', 'La visita', 'Tocá el círculo ✓ de la izquierda cuando pasás por el cliente.'],
    ['🏆', 'Mi avance', 'Mirá cuántos indicadores cumpliste y cuánto vas ganando. 🟢 cumplido · 🟡 te falta poco · 🔴 te falta más. Tocá uno para ver a qué clientes les falta.'],
    ['🏅', 'Mis ventas', 'Mirá tu puesto entre los vendedores, cuánto vendiste, cuánto te falta y cuánto cobrás. En «Mi objetivo» está tu meta del mes.'],
    ['📄', 'PDF', 'Tocá «PDF» arriba a la derecha para descargar tu avance o tu matriz.']
  ];
  return `<h2>👋 Cómo se usa la app</h2>` + pasos.filter(Boolean).map(([ic, t, d], i) => `<div class="paso"><div class="pic">${ic}</div><div><b>${i + 1}. ${esc(t)}</b><div class="small muted" style="margin-top:2px">${esc(d)}</div></div></div>`).join('') +
    `<button class="btn blk" style="margin-top:14px" data-a="guiaOk" data-r="${esc(rol)}">¡Entendido!</button>`;
}
function hojaInstalar() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<h2>Instalar la app</h2>${ios ? `<p>En el iPhone, abrí este link en <b>Safari</b> y:</p><ol><li>Tocá <b>Compartir</b> (el cuadrado con la flecha ⬆️).</li><li>Elegí <b>Agregar a inicio</b>.</li><li>Tocá <b>Agregar</b>. Te queda el ícono rojo en la pantalla.</li></ol>`
    : `<p>En Android, con <b>Chrome</b>:</p><ol><li>Tocá el menú <b>⋮</b> (arriba a la derecha).</li><li>Elegí <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.</li><li>Confirmá. Te queda el ícono rojo con las demás apps.</li></ol>`}
    <button class="btn blk" data-a="cerrarHoja">Listo</button>`;
}

/* ============================ acciones ============================ */
function pantallaActual() { return S.pila.length ? S.pila[S.pila.length - 1] : S.base; }
function apilar(sc) { S.pila.push(sc); S.ui.abierto = null; history.pushState({ n: S.pila.length }, ''); window.scrollTo(0, 0); pintar(); }
const ACC = {
  recargar: () => location.reload(),
  modoLogin: d => { S.ui.login.modo = d.m; S.ui.login.err = S.ui.login.ok = ''; pintar(); },
  async entrar() {
    const L = leerLogin(); L.err = L.ok = '';
    if (!L.email || !L.clave) { L.err = 'Completá el mail y la clave.'; return pintar(); }
    L.busy = true; pintar();
    try { await api.login(L.email.trim(), L.clave); L.clave = ''; } catch (e) { L.err = msgErr(e); }
    L.busy = false; pintar();
  },
  async crearCuenta() {
    const L = leerLogin(); L.err = L.ok = '';
    if (!L.email || !L.clave) { L.err = 'Completá el mail y la clave.'; return pintar(); }
    if (L.clave !== L.clave2) { L.err = 'Las dos claves no son iguales.'; return pintar(); }
    try { localStorage.setItem('cob_nombre', L.nombre || ''); } catch (_) { }
    L.busy = true; pintar();
    try { await api.registrar(L.email.trim(), L.clave); L.clave = L.clave2 = ''; L.modo = 'entrar'; } catch (e) { L.err = msgErr(e); }
    L.busy = false; pintar();
  },
  async olvide() {
    const L = leerLogin(); L.err = L.ok = '';
    if (!L.email) { L.err = 'Escribí tu mail arriba y volvé a tocar "¿Olvidaste tu clave?".'; return pintar(); }
    try { await api.resetClave(L.email.trim()); L.ok = 'Te mandamos un mail a ' + L.email.trim() + ' para elegir una clave nueva (mirá también en Spam).'; } catch (e) { L.err = msgErr(e); }
    pintar();
  },
  salir: async () => { cerrarHoja(); S.verComo = null; S.base = null; S.pila = []; S.solicitado = false; await api.salir(); },
  menu: () => abrirHoja(hojaMenu),
  pdfMenu: () => { if (S.pdf && S.pdf.url) URL.revokeObjectURL(S.pdf.url); S.pdf = {}; abrirHoja(hojaPdf); },
  async pdfHacer(d) {
    if (S.pdf && S.pdf.estado === 'armando') return;
    const yo = S.pdf = { estado: 'armando', nombre: 'Puede tardar unos segundos' }; pintarHoja();
    await new Promise(r => setTimeout(r, 60));
    let res;
    try { const file = await armarPdf(d); res = { estado: 'listo', file, nombre: file.name, url: URL.createObjectURL(file) }; }
    catch (e) { console.error(e); res = { err: 'No se pudo armar el PDF: ' + (e.code ? msgErr(e) : e.message) }; }
    if (S.pdf !== yo) { if (res.url) URL.revokeObjectURL(res.url); return; }
    S.pdf = res; if (hoja === hojaPdf) pintarHoja();
  },
  async pdfCompartir() { try { await navigator.share({ files: [S.pdf.file], title: S.pdf.nombre }); } catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir: tocá Descargar.'); } },
  guia: () => { const sc = pantallaActual(); const rol = sc && sc.tipo === 'suc' ? 'supervisor' : 'vendedor'; abrirHoja(() => hojaGuia(rol, sc && sc.lista && sc.lista.length > 1)); },
  guiaOk: d => { try { localStorage.setItem('cob_guia2_' + (d.r || 'vendedor'), '1'); } catch (_) { } cerrarHoja(); },
  cerrarHoja: () => cerrarHoja(),
  async miClave() { cerrarHoja(); try { await api.resetClave(S.user.email); toast('Te mandamos un mail para elegir una clave nueva.'); } catch (e) { toast(msgErr(e)); } },
  instalar: async () => {
    try { localStorage.setItem('cob_inst', '1'); } catch (_) { }
    if (S.instalar) { const p = S.instalar; S.instalar = null; cerrarHoja(); p.prompt(); try { await p.userChoice; } catch (_) { } pintar(); }
    else abrirHoja(hojaInstalar);
  },
  noInstalar: () => { try { localStorage.setItem('cob_inst', '1'); } catch (_) { } pintar(); },
  tab: d => { const sc = pantallaActual(); if (sc) { sc.tab = d.t; S.ui.abierto = null; if (d.t !== 'cli') S.ui.filtroInd = null; window.scrollTo(0, 0); pintar(); } },
  area: d => { const sc = pantallaActual(); if (!sc) return; const k = d.k === 'cob' ? undefined : d.k; if (sc.area === k) return; sc.area = k; const v = sc.tipo === 'vend', P = S.docs['publico/ventas'], D = v && S.docs['ventas/' + sucDe(sc.id)];
    sc.tab = k === 'ven' ? (v ? (P && (!P.hasta || (D && !(D.vendido > 0))) ? 'obj' : 'mv') : (P && !P.hasta ? 'sf' : 'sv')) : k === 'hist' ? 'hist' : v ? (sc.modo === 'lectura' ? 'av' : 'dia') : 'suc'; S.ui.pos = S.ui.ficha = S.ui.hist = null; window.scrollTo(0, 0); pintar(); },
  resSuc: d => { const r = R(); r.suc = d.s; r.op = {}; window.scrollTo(0, 0); pintar(); },
  resOp: d => { const r = R(); r.op[d.k] = !r.op[d.k]; pintar(); },
  resVm: d => { R().vm = d.k; pintar(); },
  resEst: d => { R().est = d.e; R().op.ctodos = false; pintar(); },
  resMes: d => { R().mes = d.m; pintar(); },
  resMm: d => { R().mm = d.k; pintar(); },
  cmpMet: d => { S.ui.cmp.met = d.k; pintar(); },
  cmpMes: d => { S.ui.cmp.mes = d.m; pintar(); },
  resVend: d => apilar({ tipo: 'vend', id: d.v, modo: 'lectura', area: 'ven', tab: 'mv' }),
  pos: d => { S.ui.pos = S.ui.pos === d.k ? null : d.k; pintar(); },
  ficha: d => { S.ui.ficha = S.ui.ficha === d.v ? null : d.v; pintar(); },
  hist: d => { S.ui.hist = S.ui.hist === d.m ? null : d.m; pintar(); },
  atras: () => history.back(),
  dia: d => { S.ui.dia = +d.d; pintar(); },
  filtro: d => { S.ui.filtro = d.f; pintar(); },
  sinFiltroInd: () => { S.ui.filtroInd = null; pintar(); },
  verInd: d => { const sc = pantallaActual(); S.ui.filtroInd = d.i; S.ui.filtro = 'todos'; S.ui.q = ''; sc.tab = 'cli'; window.scrollTo(0, 0); pintar(); },
  abrir: d => { S.ui.abierto = S.ui.abierto === d.k ? null : d.k; pintar(); },
  visita: d => {
    const sc = pantallaActual(), av = S.docs['publico/avance']; if (!av || sc.modo === 'lectura') return;
    const mp = marcasPath(sc, av), M = S.docs[mp] || {}, hoy = hoyISO();
    const ya = (M.visitas || {})[d.c] === hoy;
    api.guardar(mp, { visitas: { [d.c]: ya ? BORRAR : hoy }, t: AHORA, quien: S.user.uid }, true).catch(e => toast(msgErr(e)));
    if (!ya && navigator.vibrate) navigator.vibrate(15);
  },
  tic: d => {
    const sc = pantallaActual(), av = S.docs['publico/avance']; if (!av || sc.modo === 'lectura') return;
    const mp = marcasPath(sc, av), M = S.docs[mp] || {};
    const ya = ((M.ventas || {})[d.c] || {})[d.i];
    const hoy = hoyISO(), data = { ventas: { [d.c]: { [d.i]: ya ? BORRAR : hoy } }, t: AHORA, quien: S.user.uid };
    if (!ya && (M.visitas || {})[d.c] !== hoy) data.visitas = { [d.c]: hoy };   // si vendió, lo visitó
    api.guardar(mp, data, true).catch(e => toast(msgErr(e)));
    if (!ya) { if (navigator.vibrate) navigator.vibrate(15); toast('Marcado: queda a confirmar hasta que figure en la venta'); }
  },
  abrirVend: d => { apilar({ tipo: 'vend', id: d.v, modo: 'lectura', tab: 'av' }); },
  abrirSuc: d => apilar({ tipo: 'suc', id: d.s, modo: 'admin', tab: 'suc' }),
  cambiarSuc: d => { const sc = pantallaActual(); sc.id = d.s; S.ui.indSuc = null; pintar(); },
  indSuc: d => { S.ui.indSuc = S.ui.indSuc === d.i ? null : d.i; pintar(); },
  marcasAb: d => { S.ui.marcasAb = S.ui.marcasAb === d.v ? null : d.v; pintar(); },
  verComoMenu: () => { ver('admin/indice'); abrirHoja(hojaVerComo); },
  verComo: d => { S.verComo = { tipo: d.t, id: d.i, nombre: d.n, lista: d.l ? String(d.l).split(',') : null }; reiniciarUI(); cerrarHoja(); window.scrollTo(0, 0); pintar(); },
  salirVerComo: () => { S.verComo = null; reiniciarUI(); cerrarHoja(); window.scrollTo(0, 0); pintar(); },
  async borrarPrueba() {
    const av = S.docs['publico/avance']; if (!av || !S.verComo) return;
    try { await api.borrar('pruebas/' + av.mes + '/v/' + S.verComo.id); toast('Listo: borré las marcas de prueba.'); } catch (e) { toast(msgErr(e)); }
    cerrarHoja();
  },
  elegirPub: () => $('#fpub').click(),
  async publicar() {
    const P = S.ui.pub; if (!P || !(P.d || P.v) || P.busy) return;
    P.busy = true; P.err = ''; pintar();
    try {
      let idx = await api.leer('admin/indice'); const ops = [], hechos = [];
      if (P.d) {
        const d = P.d, av = await api.leer('publico/avance'), sh = av && d.mes < av.mes;
        if (!sh) {
          const vIds = new Set(d.vendedores.map(v => v.id)), sIds = new Set(d.sucursales.map(s => s.id));
          ((idx && idx.vendedores) || []).forEach(v => { if (!vIds.has(v.id)) ops.push({ del: true, path: 'vendedores/' + v.id }); });
          ((idx && idx.sucursales) || []).forEach(s => { if (!sIds.has(s.id)) ops.push({ del: true, path: 'sucursales/' + s.id }); });
          d.sucursales.forEach(s => ops.push({ path: 'sucursales/' + s.id, data: Object.assign({}, s, { fecha: d.fecha, mes: d.mes }) }));
          d.vendedores.forEach(v => ops.push({ path: 'vendedores/' + v.id, data: Object.assign({}, v, { fecha: d.fecha, mes: d.mes }) }));
          const hist = [{ fecha: d.fecha, generado: d.generado || '', publicado: new Date().toISOString(), archivo: d.archivo || '' }].concat((idx && idx.historial) || []).slice(0, 40);
          idx = { fecha: d.fecha, mes: d.mes, sucursales: d.sucursales.map(s => ({ id: s.id, nombre: s.nombre, corto: s.corto, zona: !!s.zona })), vendedores: d.vendedores.map(v => ({ id: v.id, nombre: v.nombre, sucursal: v.sucursal, sucursalNombre: v.sucursalNombre })), historial: hist };
          ops.push({ path: 'admin/indice', data: idx });
          ops.push({ path: 'publico/avance', data: { fecha: d.fecha, mes: d.mes, generado: d.generado || '', archivo: d.archivo || '', objetivos: d.objetivos || '', t: AHORA } });
        }
        ops.push(...opsHistCob(d)); hechos.push('coberturas');
      }
      if (P.v) {
        const pv = await api.leer('publico/ventas'), enl = Object.assign({}, await api.leer('admin/enlaces'), P.enl || {});
        if (P.enl && Object.values(P.enl).some(Boolean)) ops.push({ path: 'admin/enlaces', data: enl });
        ops.push(...await opsVentas(P.v, idx, enl, !!(pv && P.v.mes < pv.mes))); hechos.push('ventas');
      }
      await api.lote(ops);
      S.ui.pub = null; reintentarErrores(); toast('¡Publicado! ' + (hechos.length > 1 ? 'Coberturas y ventas' : hechos[0] === 'ventas' ? 'Ventas' : 'Coberturas') + ' ya se ven en la app.');
    } catch (e) { console.error(e); P.busy = false; P.err = 'No se pudo publicar: ' + (e.code === 'permission-denied' ? 'Firebase no lo permitió. Fijate de haber pegado las reglas nuevas en Firestore › Reglas.' : msgErr(e)); }
    pintar();
  },
  nuevoUsr: d => {
    const idx = S.docs['admin/indice'] || {}; const v = d.v ? (idx.vendedores || []).find(x => x.id === d.v) : null;
    S.form = { modo: 'nuevo', rol: 'vendedor', vendedor: v ? v.id : '', sucursales: [], nombre: v ? titulo(v.nombre) : '', email: '', clave: claveNueva(), activo: true };
    abrirHoja(hojaUsuario);
  },
  habilitar: d => {
    const s = (S.docs['col:solicitudes'] || []).find(x => x.id === d.u); if (!s) return;
    S.form = { modo: 'habilitar', uid: s.id, rol: 'vendedor', vendedor: '', sucursales: [], nombre: s.data.nombre || '', email: s.data.email || '', activo: true };
    abrirHoja(hojaUsuario);
  },
  editarUsr: d => {
    const u = (S.docs['col:usuarios'] || []).find(x => x.id === d.u); if (!u) return;
    S.form = Object.assign({ modo: 'editar', uid: u.id, sucursales: [], vendedor: '' }, JSON.parse(JSON.stringify(u.data)));
    abrirHoja(hojaUsuario);
  },
  fRol: d => { S.form.rol = d.r; pintarHoja(); },
  async guardarUsr() {
    const F = S.form; F.err = '';
    const email = String(F.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { F.err = 'Revisá el mail.'; return pintarHoja(); }
    if (F.rol === 'vendedor' && !F.vendedor) { F.err = 'Elegí qué vendedor es.'; return pintarHoja(); }
    if (F.rol === 'supervisor' && !(F.sucursales || []).length) { F.err = 'Marcá al menos una sucursal.'; return pintarHoja(); }
    if (F.modo === 'nuevo' && String(F.clave || '').length < 6) { F.err = 'La clave tiene que tener al menos 6 caracteres.'; return pintarHoja(); }
    const idx = S.docs['admin/indice'] || {};
    let nombre = String(F.nombre || '').trim();
    if (!nombre && F.rol === 'vendedor') { const v = (idx.vendedores || []).find(x => x.id === F.vendedor); nombre = v ? titulo(v.nombre) : ''; }
    let sucs = [];
    if (F.rol === 'supervisor') { const set = new Set(); (F.sucursales || []).forEach(id => { const s = (idx.sucursales || []).find(x => x.id === id); (s && !s.zona ? zonasDe(idx, s) : [id]).forEach(z => set.add(z)); }); sucs = [...set]; }
    const perfil = { email, nombre, rol: F.rol, vendedor: F.rol === 'vendedor' ? F.vendedor : null, sucursales: sucs, activo: F.activo !== false, t: AHORA };
    F.busy = true; pintarHoja();
    try {
      let uid = F.uid;
      if (F.modo === 'nuevo') uid = await api.crearCuenta(email, F.clave);
      await api.guardar('usuarios/' + uid, perfil, false);
      if (F.modo === 'habilitar') await api.borrar('solicitudes/' + uid).catch(() => { });
      if (F.modo === 'nuevo') {
        const msg = mensajeAcceso(nombre, email, F.clave);
        S.form = { modo: 'listo', msg };
        abrirHoja(() => `<h2>¡Listo! Mandale esto a ${esc(nombre || email)}</h2><div class="mensaje">${esc(msg)}</div>
          <a class="btn blk" style="margin-top:12px;text-align:center;text-decoration:none;background:#1FA855" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Mandar por WhatsApp</a>
          <button class="btn sec blk" style="margin-top:8px" data-a="copiarMsg">Copiar el mensaje</button>
          <button class="btn sec blk" style="margin-top:8px" data-a="cerrarHoja">Cerrar</button>`);
      } else { cerrarHoja(); toast('Guardado.'); }
    } catch (e) {
      F.busy = false;
      F.err = e && e.code === 'auth/email-already-in-use' ? 'Ese mail ya tiene cuenta. Pedile a la persona que entre a la app con su clave: te va a aparecer en "Pedidos de acceso" para habilitarla.' : msgErr(e);
      pintarHoja();
    }
  },
  async copiarMsg() { try { await navigator.clipboard.writeText(S.form.msg); toast('Copiado'); } catch (_) { toast('No se pudo copiar: mantené apretado el texto para copiarlo.'); } },
  async resetUsr() { try { await api.resetClave(S.form.email); toast('Le mandamos el mail a ' + S.form.email); } catch (e) { toast(msgErr(e)); } },
  async pausarUsr() {
    const F = S.form; try { await api.guardar('usuarios/' + F.uid, { activo: !F.activo, t: AHORA }, true); cerrarHoja(); toast(F.activo ? 'Acceso quitado.' : 'Acceso devuelto.'); } catch (e) { F.err = msgErr(e); pintarHoja(); }
  }
};
function leerLogin() {
  const L = S.ui.login, v = id => { const n = document.getElementById(id); return n ? n.value : null; };
  [['lmail', 'email'], ['lcla', 'clave'], ['lnom', 'nombre'], ['lcla2', 'clave2']].forEach(([id, k]) => { const x = v(id); if (x != null) L[k] = x; });
  return L;
}
function setRuta(o, ruta, v) { const p = ruta.split('.'); let x = o; for (let i = 0; i < p.length - 1; i++) x = x[p[i]]; x[p[p.length - 1]] = v; }
async function leerArchivosPub(files) {
  const P = S.ui.pub = {};
  for (const file of files) {
    try {
      const d = JSON.parse(await file.text());
      if (d.app === 'action-coberturas' && Array.isArray(d.vendedores) && Array.isArray(d.sucursales)) { if (!d.fecha || !d.mes) throw new Error('Al archivo de coberturas le falta la fecha del avance.'); P.d = d; }
      else if (d.app === 'action-ventas' && Array.isArray(d.sucursales)) { if (!d.mes) throw new Error('Al archivo de ventas le falta el mes.'); P.v = d; }
      else throw new Error(`"${file.name}" no es un archivo de "Exportar para la app".`);
    } catch (e) { P.err = e.name === 'SyntaxError' ? `No se pudo leer "${file.name}": no es un archivo válido.` : e.message; }
  }
  pintar();
}

/* ============================ arranque ============================ */
function eventos() {
  document.addEventListener('click', e => {
    if (e.target.classList && e.target.classList.contains('velo')) { cerrarHoja(); return; }
    const el = e.target.closest('[data-a]'); if (!el) return;
    const f = ACC[el.dataset.a]; if (!f) return;
    e.preventDefault(); e.stopPropagation();
    f(el.dataset, el, e);
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.in) { setRuta(S.ui, el.dataset.in, el.value); if (el.dataset.re != null) pintar(); }
    if (el.dataset.f && S.form) S.form[el.dataset.f] = el.value;
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.file === 'pub' && el.files && el.files[0]) { const fs = [...el.files]; el.value = ''; leerArchivosPub(fs); }
    if (el.dataset.cmp && S.ui.cmp) { S.ui.cmp[el.dataset.cmp] = el.value; el.blur(); pintar(); }
    if (el.dataset.enl && S.ui.pub) { S.ui.pub.enl = Object.assign({}, S.docs['admin/enlaces'], S.ui.pub.enl, { [el.dataset.enl]: el.value }); pintar(); }
    if (el.dataset.fs && S.form) { const l = new Set(S.form.sucursales || []); el.checked ? l.add(el.dataset.fs) : l.delete(el.dataset.fs); S.form.sucursales = [...l]; }
    if (el.dataset.f && S.form) {
      S.form[el.dataset.f] = el.value;
      if (el.dataset.f === 'vendedor' && !S.form.nombre) { const v = ((S.docs['admin/indice'] || {}).vendedores || []).find(x => x.id === el.value); if (v) { S.form.nombre = titulo(v.nombre); pintarHoja(); } }
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.closest && e.target.closest('.acceso')) { const b = $('.acceso .btn'); if (b) b.click(); }
  });
  window.addEventListener('popstate', () => { if (ignorarPop) { ignorarPop = false; return; } if (hoja) { cerrarHoja(true); return; } if (S.pila.length) { S.pila.pop(); S.ui.abierto = null; pintar(); } });
  window.addEventListener('online', () => { S.online = true; reintentarErrores(); pintar(); });
  setInterval(() => { if (document.visibilityState === 'visible' && Object.keys(S.errs).length) reintentarErrores(); }, 30000);
  window.addEventListener('offline', () => { S.online = false; pintar(); });
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.instalar = e; });
  // al volver a la app al otro día, refresca "hoy"
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { reintentarErrores(); pintar(); } });
}
(async () => {
  for (const id of ['capa', 'toasts']) if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.appendChild(d); }
  { const f = document.createElement('input'); f.type = 'file'; f.id = 'fpub'; f.accept = '.json,application/json'; f.multiple = true; f.hidden = true; f.dataset.file = 'pub'; document.body.appendChild(f); }
  eventos();
  try { api = window.__crearMock ? window.__crearMock({ BORRAR, AHORA }) : await apiFirebase(); }
  catch (e) { $('#app').innerHTML = `<div class="acceso"><h1>No se pudo abrir</h1><p class="muted">${esc(e.message)}</p><button class="btn" data-a="recargar">Reintentar</button></div>`; return; }
  api.onAuth(u => {
    if (!u) { soltarTodo(); S.user = null; S.base = null; S.pila = []; S.verComo = null; }
    else if (!S.user || S.user.uid !== u.uid) { soltarTodo(); S.user = u; S.base = null; S.pila = []; S.verComo = null; S.solicitado = false; S.guiaVista = false; reiniciarUI(); }
    pintar();
  });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !window.__crearMock) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
})();
