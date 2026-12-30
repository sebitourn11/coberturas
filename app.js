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
function reiniciarUI() { Object.assign(S.ui, { q: '', filtro: 'todos', filtroInd: null, dia: null, abierto: null, indSuc: null, marcasAb: null, pub: null }); }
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
  $('#app').innerHTML = html;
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
    S.guiaVista = true; let visto = false; try { visto = localStorage.getItem('cob_guia1_' + perfil.rol) === '1'; } catch (_) { }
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
      : `<span class="pto"></span><span>${avance ? `Datos al <b>${fDM(avance.fecha)}</b> · ${esc(mesNombre(avance.mes))}` : 'Conectado'}</span>`);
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
function vistaVend(sc, avance) {
  const V = ver('vendedores/' + sc.id);
  const mp = marcasPath(sc, avance);
  const M = ver(mp);
  const tit = { titulo: V ? titulo(V.nombre) : 'Vendedor', sub: V ? nombreSuc(V.sucursal) : '' };
  const nav = [['dia', '📅', 'Mi día'], ['cli', '👥', sc.modo === 'lectura' ? 'Clientes' : 'Mis clientes'], ['av', '🏆', sc.modo === 'lectura' ? 'Avance' : 'Mi avance']];
  if (S.errs['vendedores/' + sc.id]) return Object.assign(tit, { cuerpo: `<div class="card">${vacio('🔒', 'No se pudo abrir la cartera', esc(msgErr({ code: S.errs['vendedores/' + sc.id] })))}</div>`, nav: null });
  if (V === undefined) return Object.assign(tit, { cuerpo: cargando('Cargando la cartera…'), nav });
  if (!V) return Object.assign(tit, { cuerpo: `<div class="card">${vacio('🔎', 'No está tu cartera en el último avance', 'Avisale a administración para que lo revise.')}</div>`, nav: null });
  if (M === undefined && !S.errs[mp]) return Object.assign(tit, { cuerpo: cargando(), nav });
  const X = armar(V, M || {}, avance.fecha);
  if (sc.modo === 'lectura') tit.sub = (tit.sub ? tit.sub + ' · ' : '') + 'solo lectura';
  let cuerpo = '';
  if (V.fecha && V.fecha !== avance.fecha) cuerpo += `<div class="aviso inf">Esta cartera es del avance al ${fDM(V.fecha)}.</div>`;
  if (sc.tab === 'av') cuerpo += vendAvance(sc, V, X);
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
      <div class="small muted">${yo ? 'Premio que vas ganando' : 'Premio que va ganando'}</div>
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
  const nav = [['suc', '🏢', sc.lista && sc.lista.length > 1 ? 'Zona' : 'Sucursal'], ['vends', '👥', 'Vendedores'], ['marcas', '⏳', 'A confirmar']];
  if (!sc.id) return Object.assign(r, { cuerpo: `<div class="card">${vacio('🏢', 'No tenés sucursales asignadas', 'Avisale a administración.')}</div>`, nav: null });
  let h = '';
  if (sc.lista && sc.lista.length > 1) {
    let tot = 0, todas = true;
    h += `<div class="zonas">${sc.lista.map(id => { const d = ver('sucursales/' + id); if (d) tot += Number(d.premioSup) || 0; else todas = false;
      return `<button class="zona ${id === sc.id ? 'on' : ''}" data-a="cambiarSuc" data-s="${esc(id)}"><span class="zt">${String(id).startsWith('zn_') ? '🆕' : '🏠'} ${esc(nombreZona(id, sc.lista))}</span><span class="zs">${d ? `✅ ${d.cumplidos}/${d.totalInd} · 💰 ${fmtP(d.premioSup)}` : '…'}</span></button>`; }).join('')}</div>`;
    if (todas) h += `<div class="small" style="margin:-4px 4px 12px">💰 Entre las ${sc.lista.length} zonas ${sc.modo === 'propio' ? 'vas cobrando' : 'va cobrando'} <b>${fmtP(tot)}</b>. Tocá una zona para ver su información.</div>`;
  }
  if (S.errs['sucursales/' + sc.id]) return Object.assign(r, { cuerpo: h + `<div class="card">${vacio('🔒', 'No se pudo abrir la sucursal', esc(msgErr({ code: S.errs['sucursales/' + sc.id] })))}</div>`, nav: null });
  if (D === undefined) return Object.assign(r, { cuerpo: h + cargando(), nav });
  if (!D) return Object.assign(r, { cuerpo: h + `<div class="card">${vacio('🔎', 'Esta sucursal no está en el último avance')}</div>`, nav });
  if (sc.tab === 'vends') h += sucVendedores(sc, D, avance);
  else if (sc.tab === 'marcas') h += panelMarcas(D.vendedores.map(v => ({ id: v.id, nombre: v.nombre })), avance);
  else h += sucResumen(sc, D);
  return Object.assign(r, { cuerpo: h, nav });
}
function sucResumen(sc, D) {
  const um = umbralSuc(D);
  let h = `<div class="card premio"><div class="row"><div class="big">💰</div><div class="sp">
      <div class="small muted">Premio del supervisor${sc.lista && sc.lista.length > 1 ? ' en esta zona' : ''}</div>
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

/* ============================ administración ============================ */
function navAdmin() { return [['sucs', '🏢', 'Sucursales'], ['marcas', '⏳', 'A confirmar'], ['pub', '⬆️', 'Publicar'], ['usr', '👤', 'Usuarios']]; }
function vistaAdmin(sc, avance) {
  const r = { titulo: 'Coberturas', sub: 'Administración · ' + (S.user.email || ''), nav: navAdmin() };
  const idx = ver('admin/indice');
  let h = '';
  if (sc.tab === 'pub') h = adminPublicar(avance, idx);
  else if (sc.tab === 'usr') h = adminUsuarios(idx);
  else if (!avance) h = sinAvance(true);
  else if (idx === undefined) h = cargando();
  else if (sc.tab === 'marcas') {
    const l = []; (idx && idx.sucursales || []).forEach(s => (idx.vendedores || []).filter(v => v.sucursal === s.id).forEach(v => l.push({ id: v.id, nombre: v.nombre, grupo: nombreSuc(s.id, s) })));
    h = panelMarcas(l, avance, true);
  } else h = adminSucursales(idx, avance);
  return Object.assign(r, { cuerpo: h });
}
function adminSucursales(idx, avance) {
  let h = `<div class="card row"><div class="sp"><b>Avance publicado al ${fDMA(avance.fecha)}</b><div class="small muted">${esc(mesNombre(avance.mes))}${avance.archivo ? ' · ' + esc(avance.archivo) : ''}</div></div>
    <button class="btn chico sec" data-a="verComoMenu">👁 Ver como…</button></div>`;
  (idx && idx.sucursales || []).forEach(s => {
    const D = ver('sucursales/' + s.id);
    h += `<div class="card" data-a="abrirSuc" data-s="${esc(s.id)}" style="cursor:pointer"><div class="row"><div class="sp"><b>${s.zona ? '🆕' : '🏢'} ${esc(nombreSuc(s.id, s))}</b>${s.zona ? ' <span class="small muted">(parte de Villa Ángela)</span>' : ''}
      <div class="small muted">${D ? `${fmtN(D.padron)} clientes · ${D.vendedores.length} vendedores` : 'cargando…'}</div></div>
      ${D ? `<div style="text-align:right"><div class="num" style="font-weight:800">${D.cumplidos}/${D.totalInd}</div><div class="small" style="color:var(--ok);font-weight:700">${fmtP(D.premioSup)}</div></div>` : ''}<span class="muted">›</span></div>
      ${D ? `<div style="margin-top:10px">${barra(D.cumplidos, D.totalInd)}</div>` : ''}</div>`;
  });
  return h;
}
function adminPublicar(avance, idx) {
  let h = `<div class="card"><h2>Publicar un avance</h2>
    <p class="small muted" style="margin:0 0 12px">1) En <b>Control de Coberturas</b>, pestaña <b>Cargar datos</b>, tocá <b>Exportar para la app</b>.<br>2) Elegí acá el archivo que se descargó (app-coberturas_….json).<br>3) Revisá y tocá <b>Publicar</b>: todos lo ven al instante.</p>
    <label class="btn blk sec" style="text-align:center">📄 Elegir archivo<input type="file" accept=".json,application/json" data-file="pub" hidden></label>`;
  const P = S.ui.pub;
  if (P && P.err) h += `<div class="err">${esc(P.err)}</div>`;
  if (P && P.d) {
    const d = P.d, nCli = d.vendedores.reduce((n, v) => n + (v.clientes || []).length, 0);
    const misma = avance && avance.fecha === d.fecha, vieja = avance && d.fecha < avance.fecha;
    h += `<div class="card" style="background:var(--suave);box-shadow:none;margin-top:12px"><b>Avance al ${fDMA(d.fecha)}</b> · ${esc(mesNombre(d.mes))}
      <div class="small muted" style="margin-top:4px">${d.sucursales.length} sucursales · ${d.vendedores.length} vendedores · ${fmtN(nCli)} clientes · objetivos ${esc(d.objetivos || '')}<br>Archivo: ${esc(P.nombre)}${d.generado ? ' · armado el ' + fHora(d.generado) : ''}</div>
      ${d.sucursales.map(s => `<div class="small" style="margin-top:6px">• ${esc(nombreSuc(s.id, s))}: ${s.cumplidos}/${s.totalInd} cumplidos · ${s.vendedores.length} vendedores</div>`).join('')}
      ${misma ? `<div class="aviso" style="margin-top:10px">Ya hay publicado un avance al ${fDM(d.fecha)}: si publicás, lo reemplaza.</div>` : ''}
      ${vieja ? `<div class="aviso" style="margin-top:10px">Ojo: este avance (${fDM(d.fecha)}) es <b>más viejo</b> que el publicado (${fDM(avance.fecha)}).</div>` : ''}
      ${avance && avance.mes !== d.mes ? `<div class="aviso inf" style="margin-top:10px">Cambia el mes (${esc(mesNombre(d.mes))}): las marcas "a confirmar" arrancan de cero.</div>` : ''}
      <button class="btn blk" style="margin-top:12px" data-a="publicar" ${P.busy ? 'disabled' : ''}>${P.busy ? 'Publicando…' : 'Publicar para todos'}</button></div>`;
  }
  h += `</div>`;
  if (avance) h += `<div class="card"><b>Publicado ahora:</b> avance al ${fDMA(avance.fecha)} · ${esc(mesNombre(avance.mes))}${avance.archivo ? `<div class="small muted">${esc(avance.archivo)}</div>` : ''}</div>`;
  const hist = idx && idx.historial || [];
  if (hist.length) h += `<h3>Últimas publicaciones</h3><div class="card pl"><table class="tb">${hist.slice(0, 10).map(x => `<tr><td>Avance al ${fDM(x.fecha)}</td><td class="r small muted">publicado ${fHora(x.publicado)}</td></tr>`).join('')}</table></div>`;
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
    h += pdfOp('🏆', mio ? 'Mi avance' : 'Su avance', 'Todos los indicadores: objetivo, cuánto falta y premio', 'vend', 'avance', sc.id);
    h += pdfOp('📋', mio ? 'Mi matriz completa' : 'Su matriz completa', 'Todos los clientes por ruta, con lo que le falta a cada uno', 'vend', 'matriz', sc.id);
    const dias = [...new Set((V && V.grupos || []).flatMap(g => g.cod ? g.dias || [] : []))].sort();
    if (dias.length) h += `<h3>📅 Matriz de un solo día</h3><div class="chips" style="flex-wrap:wrap">${dias.map(d => `<button class="chip" data-a="pdfHacer" data-t="vend" data-q="matriz" data-i="${esc(sc.id)}" data-d="${d}">${d === diaHoy() ? 'Hoy · ' : ''}${DIAS[d][1]}</button>`).join('')}</div>`;
  } else {
    const ids = sc.tipo === 'suc' ? (sc.lista && sc.lista.length ? sc.lista : [sc.id]) : ((S.docs['admin/indice'] || {}).sucursales || []).map(s => s.id);
    ids.forEach(id => {
      h += `<h3>${String(id).startsWith('zn_') ? '🆕' : '🏢'} ${esc(nombreZona(id, sc.lista))}</h3>`;
      h += pdfOp('🏆', 'Avance', 'El total y una hoja por vendedor', 'suc', 'avance', id);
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
    varias ? ['🏠🆕', 'Elegí la zona', 'Arriba de todo elegís qué mirar: zona vieja o zona nueva. Cada una muestra sus indicadores, sus vendedores y lo que cobrás ahí.'] : null,
    ['🏢', 'Indicadores', 'Cada indicador tiene su semáforo: 🟢 cumplido · 🟡 falta poco · 🔴 falta más.'],
    ['👆', 'Cada vendedor', 'Tocá un indicador y ves cuánto tiene, el objetivo y cuánto le falta a cada vendedor.'],
    ['👥', 'Vendedores', 'En «Vendedores» ves el avance y el premio de cada uno. Tocá uno para ver sus clientes.'],
    ['⏳', 'A confirmar', 'Lo que los vendedores marcan como vendido. Cuando aparece en la venta, pasa a ✅ facturado.'],
    ['📄', 'PDF', 'Tocá «PDF» arriba a la derecha para descargar o mandar por WhatsApp el avance o la matriz.']
  ] : [
    ['📅', 'Mi día', 'Te muestra los clientes de tus rutas de hoy. Arriba podés elegir otro día.'],
    ['👆', 'Tocá un cliente', 'Vas a ver lo que le falta vender 🛒 y lo que ya tiene ✅.'],
    ['✅', '¿Le vendiste?', 'Tocá «Lo vendí». Queda ⏳ a confirmar hasta que aparezca en la venta.'],
    ['👣', 'La visita', 'Tocá el círculo ✓ de la izquierda cuando pasás por el cliente.'],
    ['🏆', 'Mi avance', 'Mirá cuántos indicadores cumpliste y cuánto vas ganando. 🟢 cumplido · 🟡 te falta poco · 🔴 te falta más. Tocá uno para ver a qué clientes les falta.'],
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
  guiaOk: d => { try { localStorage.setItem('cob_guia1_' + (d.r || 'vendedor'), '1'); } catch (_) { } cerrarHoja(); },
  cerrarHoja: () => cerrarHoja(),
  async miClave() { cerrarHoja(); try { await api.resetClave(S.user.email); toast('Te mandamos un mail para elegir una clave nueva.'); } catch (e) { toast(msgErr(e)); } },
  instalar: async () => {
    try { localStorage.setItem('cob_inst', '1'); } catch (_) { }
    if (S.instalar) { const p = S.instalar; S.instalar = null; cerrarHoja(); p.prompt(); try { await p.userChoice; } catch (_) { } pintar(); }
    else abrirHoja(hojaInstalar);
  },
  noInstalar: () => { try { localStorage.setItem('cob_inst', '1'); } catch (_) { } pintar(); },
  tab: d => { const sc = pantallaActual(); if (sc) { sc.tab = d.t; S.ui.abierto = null; if (d.t !== 'cli') S.ui.filtroInd = null; window.scrollTo(0, 0); pintar(); } },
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
  async publicar() {
    const P = S.ui.pub; if (!P || !P.d || P.busy) return;
    P.busy = true; pintar();
    try {
      const d = P.d, idx = await api.leer('admin/indice'), ops = [];
      const vIds = new Set(d.vendedores.map(v => v.id)), sIds = new Set(d.sucursales.map(s => s.id));
      ((idx && idx.vendedores) || []).forEach(v => { if (!vIds.has(v.id)) ops.push({ del: true, path: 'vendedores/' + v.id }); });
      ((idx && idx.sucursales) || []).forEach(s => { if (!sIds.has(s.id)) ops.push({ del: true, path: 'sucursales/' + s.id }); });
      d.sucursales.forEach(s => ops.push({ path: 'sucursales/' + s.id, data: Object.assign({}, s, { fecha: d.fecha, mes: d.mes }) }));
      d.vendedores.forEach(v => ops.push({ path: 'vendedores/' + v.id, data: Object.assign({}, v, { fecha: d.fecha, mes: d.mes }) }));
      const hist = [{ fecha: d.fecha, generado: d.generado || '', publicado: new Date().toISOString(), archivo: d.archivo || '' }].concat((idx && idx.historial) || []).slice(0, 40);
      ops.push({ path: 'admin/indice', data: { fecha: d.fecha, mes: d.mes, sucursales: d.sucursales.map(s => ({ id: s.id, nombre: s.nombre, corto: s.corto, zona: !!s.zona })), vendedores: d.vendedores.map(v => ({ id: v.id, nombre: v.nombre, sucursal: v.sucursal, sucursalNombre: v.sucursalNombre })), historial: hist } });
      ops.push({ path: 'publico/avance', data: { fecha: d.fecha, mes: d.mes, generado: d.generado || '', archivo: d.archivo || '', objetivos: d.objetivos || '', t: AHORA } });
      await api.lote(ops);
      S.ui.pub = null; reintentarErrores(); toast('¡Publicado! Ya lo ven todos.');
    } catch (e) { P.busy = false; P.err = 'No se pudo publicar: ' + msgErr(e); }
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
async function leerArchivoPub(file) {
  S.ui.pub = { nombre: file.name };
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'action-coberturas' || !Array.isArray(d.vendedores) || !Array.isArray(d.sucursales)) throw new Error('Este archivo no es el que exporta Control de Coberturas (botón "Exportar para la app").');
    if (!d.fecha || !d.mes) throw new Error('Al archivo le falta la fecha del avance.');
    S.ui.pub.d = d;
  } catch (e) { S.ui.pub.err = e.message.startsWith('Unexpected') ? 'No se pudo leer el archivo (no es un .json válido).' : e.message; }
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
    if (el.dataset.file === 'pub' && el.files && el.files[0]) leerArchivoPub(el.files[0]);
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
