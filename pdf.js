// PDF de la app: avance (sucursal y vendedores) y matriz de clientes por ruta.
// Usa los mismos datos publicados que muestra la app (lo "a confirmar" no se cuenta).
const ROJO = [198, 26, 38], TINTA = [30, 27, 24], GRIS = [110, 104, 98], LINEA = [214, 208, 201], OSC = [52, 47, 43], OSC2 = [78, 71, 65];
const OKF = [209, 240, 222], OKT = [18, 105, 62], CEF = [255, 228, 130], CET = [105, 68, 0], MAF = [252, 222, 219], MAT = [180, 38, 30], ZEB = [249, 247, 244];
const NF = n => (Number(n) || 0).toLocaleString('es-AR');
const PF = n => (Math.round((Number(n) || 0) * 10) / 10).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + '%';
const FE = iso => { const p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
const DIA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

let libP = null, logosP = null;
function libreria() {
  if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
  if (!libP) libP = new Promise((ok, mal) => {
    const s = document.createElement('script'); s.src = 'jspdf.js';
    s.onload = () => window.jspdf ? ok(window.jspdf.jsPDF) : mal(new Error('no cargó el generador de PDF'));
    s.onerror = () => { libP = null; s.remove(); mal(new Error('no se pudo cargar el generador de PDF. Revisá la señal y probá de nuevo')); };
    document.head.appendChild(s);
  });
  return libP;
}
async function unLogo(url) {
  const b = await (await fetch(url)).blob();
  const d = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = mal; r.readAsDataURL(b); });
  const im = new Image(); im.src = d; await im.decode();
  return { d, r: im.naturalWidth / im.naturalHeight };
}
function logos() {
  if (!logosP) logosP = Promise.all([unLogo('icons/logo-action-blanco.png'), unLogo('icons/logo-coca-blanco.png')]).catch(() => { logosP = null; return null; });
  return logosP;
}
async function nuevoDoc() {
  const J = await libreria(), L = await logos();
  const doc = new J({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
  return { doc, L, W: doc.internal.pageSize.getWidth(), H: doc.internal.pageSize.getHeight() };
}
function recortar(doc, s, w) {
  s = String(s == null ? '' : s); if (doc.getTextWidth(s) <= w) return s;
  while (s.length > 1 && doc.getTextWidth(s + '…') > w) s = s.slice(0, -1);
  return s.replace(/\s+$/, '') + '…';
}
function franja(c, alto, M, tit, sub) {
  const { doc, L, W } = c;
  doc.setFillColor(...ROJO); doc.rect(0, 0, W, alto, 'F');
  let lw = 0;
  if (L) {
    const ha = alto * .76, wa = ha * L[0].r, hc = alto * .36, wc = hc * L[1].r, g = Math.max(2.4, alto * .13);
    doc.addImage(L[1].d, 'PNG', W - M - wc, (alto - hc) / 2, wc, hc, 'coca', 'FAST');
    doc.addImage(L[0].d, 'PNG', W - M - wc - 2 * g - wa, (alto - ha) / 2, wa, ha, 'action', 'FAST');
    doc.setDrawColor(255, 255, 255); doc.setLineWidth(.2); doc.line(W - M - wc - g, alto * .24, W - M - wc - g, alto * .76);
    lw = wc + 2 * g + wa + 4;
  }
  const w = W - 2 * M - lw;
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(alto > 18 ? 15 : 11);
  doc.text(recortar(doc, tit, w), M, alto * .46);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(alto > 18 ? 9.5 : 8);
  doc.text(recortar(doc, sub, w), M, alto * .8);
}
function numerar(c, M, txt) {
  const { doc, W, H } = c, n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...GRIS);
    doc.text((txt ? txt + '   ·   ' : '') + 'Hoja ' + i + ' de ' + n, W - M, H - 3, { align: 'right' });
  }
}

/* ---------------- avance ---------------- */
// clientes que compraron solo uno de los dos productos de un indicador, por indicador
function aMedias(vends) {
  const m = {};
  vends.forEach(v => (v.clientes || []).forEach(cl => { for (const k in cl.p || {}) { const f = cl.p[k].falta; (m[k] = m[k] || {})[f] = (m[k][f] || 0) + 1; } }));
  return m;
}
function hojaAvance(c, o) {
  const { doc, W, H } = c, M = 12, CW = W - 2 * M;
  franja(c, 22, M, o.titulo, o.sub);
  let y = 27;
  const real = o.inds.filter(i => !i.info), info = o.inds.filter(i => i.info);
  const faltaTot = real.reduce((n, i) => n + (i.dada ? 0 : Math.max(0, i.obj - i.cub)), 0);
  const cards = [['INDICADORES CUMPLIDOS', o.cumplidos + ' de ' + o.totalInd, OKT], [o.esSuc ? 'PREMIO DEL SUPERVISOR' : 'PREMIO GANADO', '$' + NF(o.premio), OKT],
    ['CARTERA', NF(o.padron) + ' clientes', TINTA], ['COBERTURAS QUE FALTAN', NF(faltaTot), MAT]];
  const gw = 4, cw = (CW - 3 * gw) / 4;
  cards.forEach(([l, v, col], i) => {
    const x = M + i * (cw + gw);
    doc.setFillColor(...ZEB); doc.setDrawColor(...LINEA); doc.setLineWidth(.2); doc.roundedRect(x, y, cw, 15, 1.6, 1.6, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(...GRIS); doc.text(l, x + 4, y + 5);
    doc.setFontSize(14); doc.setTextColor(...col); doc.text(v, x + 4, y + 11.8);
  });
  y += 19;
  const cols = [['Indicador', 78, 'l'], ['Objetivo', 0], ['Obj. %', 0], ['Tiene', 0], ['Cobertura %', 0], ['Falta', 0], ['Cumplim.', 0], ['Premio', 0]];
  const wr = (CW - 78) / 7; cols.forEach(k => { if (!k[1]) k[1] = wr; });
  const xs = []; cols.reduce((a, k) => { xs.push(a); return a + k[1]; }, M);
  // notas al pie
  const notas = [];
  real.filter(i => i.dada).forEach(i => notas.push('(*) ' + i.n + ': dado por cumplido, ' + i.dada + '.'));
  o.inds.forEach(i => { const f = o.medias && o.medias[i.k]; if (f) notas.push(i.n + ', clientes que compraron solo uno de los dos productos: ' + Object.keys(f).map(k => 'a ' + f[k] + ' les falta ' + k).join(' · ')); });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
  const lineas = []; notas.forEach(t => doc.splitTextToSize(t, CW).forEach(l => lineas.push(l)));
  const nf = o.inds.length + 1, rh = Math.min(6.2, (H - 14 - y - lineas.length * 3.3 - 3) / nf), fs = Math.min(9, rh * 1.62);
  const celda = (i, t, col, bold) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(fs); doc.setTextColor(...col);
    if (i === 0) doc.text(recortar(doc, t, cols[0][1] - 3), xs[0] + 2, y + rh * .7); else doc.text(String(t), xs[i] + cols[i][1] - 2, y + rh * .7, { align: 'right' });
  };
  doc.setFillColor(...OSC); doc.rect(M, y, CW, rh, 'F'); cols.forEach((k, i) => celda(i, k[0], [255, 255, 255], true)); y += rh;
  real.concat(info).forEach((d, r) => {
    if (r % 2) { doc.setFillColor(...ZEB); doc.rect(M, y, CW, rh, 'F'); }
    const cob = o.padron > 0 ? PF(d.cub / o.padron * 100) : '-';
    if (d.info) { [d.n + ' (informativo, no suma)', '-', '-', NF(d.cub), cob, '-', '-', '-'].forEach((t, i) => celda(i, t, GRIS)); }
    else {
      const falta = d.dada ? 0 : Math.max(0, d.obj - d.cub), ok = d.obj > 0 && falta === 0;
      const F = ok ? OKF : falta <= o.umbral ? CEF : MAF, T = ok ? OKT : falta <= o.umbral ? CET : MAT;
      doc.setFillColor(...F); doc.rect(xs[5], y, cols[5][1], rh, 'F');
      celda(0, d.n + (d.dada ? ' (*)' : ''), TINTA, true); celda(1, NF(d.obj), TINTA);
      celda(2, PF(d.pct != null ? d.pct : (o.padron > 0 ? d.obj / o.padron * 100 : 0)), GRIS); celda(3, NF(d.cub), TINTA, true); celda(4, cob, GRIS);
      celda(5, ok ? 'Cumplido' : NF(falta), T, true); celda(6, d.obj > 0 ? PF(d.cub / d.obj * 100) : '-', T); celda(7, '$' + NF(d.premio), ok ? OKT : GRIS, ok);
    }
    doc.setDrawColor(...LINEA); doc.setLineWidth(.1); doc.line(M, y + rh, M + CW, y + rh); y += rh;
  });
  y += 4; doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...GRIS); lineas.forEach(l => { doc.text(l, M, y); y += 3.3; });
  let x = M; doc.setFontSize(7.5);
  [[OKF, 'Cumplido'], [CEF, 'Faltan ' + o.umbral + ' o menos'], [MAF, 'Faltan más de ' + o.umbral]].forEach(([f, t]) => { doc.setFillColor(...f); doc.rect(x, H - 6.2, 4, 4, 'F'); doc.setTextColor(...TINTA); doc.text(t, x + 5.5, H - 3); x += 10 + doc.getTextWidth(t) + 3; });
}
// suc: documento de la sucursal (o null para un solo vendedor). vends: documentos completos de los vendedores.
export async function pdfAvance({ suc, sucNombre, vends, avance, umbralSuc, umbralVend }) {
  const c = await nuevoDoc(), al = 'Avance al ' + FE(avance.fecha);
  let pri = true; const pag = () => { if (!pri) c.doc.addPage(); pri = false; };
  if (suc) { pag(); hojaAvance(c, { titulo: sucNombre + ' · Avance de coberturas', sub: al + '   ·   ' + suc.vendedores.length + ' vendedores', inds: suc.inds, padron: suc.padron, cumplidos: suc.cumplidos, totalInd: suc.totalInd, premio: suc.premioSup, umbral: umbralSuc, esSuc: true, medias: aMedias(vends) }); }
  vends.forEach(v => { pag(); hojaAvance(c, { titulo: v.nombre + ' · Avance de coberturas', sub: sucNombre + '   ·   ' + al, inds: v.inds, padron: v.padron, cumplidos: v.cumplidos, totalInd: v.totalInd, premio: v.premio, umbral: umbralVend, medias: aMedias([v]) }); });
  numerar(c, 12); return c.doc.output('blob');
}

/* ---------------- matriz ---------------- */
export async function pdfMatriz({ sucNombre, vends, avance, dia }) {
  const c = await nuevoDoc(), { doc, W, H } = c, M = 8;
  const nW = 46, cW = 15, tW = 12, rh = 5.4, hh = 34, gx = M + nW + cW, topY = 17;
  let pri = true;
  const tilde = (x, y) => { doc.setDrawColor(...OKT); doc.setLineWidth(.45); doc.line(x - 1.3, y + .1, x - .3, y + 1.1); doc.line(x - .3, y + 1.1, x + 1.4, y - 1.2); };
  const cruz = (x, y) => { doc.setDrawColor(...MAT); doc.setLineWidth(.4); doc.line(x - 1.1, y - 1.1, x + 1.1, y + 1.1); doc.line(x + 1.1, y - 1.1, x - 1.1, y + 1.1); };
  const medalla = (x, y, t) => { const o = t === 'oro'; doc.setFillColor(...(o ? [245, 183, 49] : [176, 182, 192])); doc.setDrawColor(...(o ? [181, 120, 20] : [120, 128, 140])); doc.setLineWidth(.3); doc.circle(x, y, 1.35, 'FD'); };
  vends.forEach(v => {
    const inds = v.inds, real = inds.filter(i => !i.info).length;
    const col = Math.min(7, (W - 2 * M - nW - cW - tW) / inds.length), aw = nW + cW + tW + col * inds.length, tx = gx + col * inds.length;
    const por = new Map((v.clientes || []).map(x => [x.c, x]));
    const gs = (v.grupos || []).filter(g => dia == null || (g.dias || []).includes(dia)).map(g => ({ g, cl: g.cli.map(k => por.get(k)).filter(Boolean) })).filter(q => q.cl.length);
    if (!gs.length) return;
    const hechos = cl => inds.reduce((n, d, i) => n + (!d.info && cl.m[i] === '1' ? 1 : 0), 0);
    const todos = gs.flatMap(q => q.cl), tot = inds.map((_, i) => todos.reduce((n, q) => n + (q.m[i] === '1' ? 1 : 0), 0));
    const porHoja = Math.floor((H - topY - hh - 6 - 8) / rh);
    // cada ruta arranca en hoja nueva, salvo las que se visitan el mismo día (van juntas)
    const hojas = []; let cur = [];
    gs.forEach(q => {
      const pend = q.cl.reduce((n, x) => n + real - hechos(x), 0), enc = { q, pend };
      if (cur.length && !(q.g.junta && cur.length <= porHoja - 2)) { hojas.push(cur); cur = []; }
      cur.push(enc);
      q.cl.forEach((x, i) => { if (cur.length >= porHoja) { hojas.push(cur); cur = [{ q, pend, sigue: true }]; } cur.push({ x, i }); });
    });
    if (cur.length) hojas.push(cur);
    hojas.forEach(ls => {
      if (!pri) doc.addPage(); pri = false;
      const rutas = [...new Set(ls.filter(l => l.q).map(l => l.q.g.titulo))].join(' + ');
      franja(c, 15, M, 'Matriz de clientes · ' + v.nombre, sucNombre + '   ·   al ' + FE(avance.fecha) + (dia != null ? '   ·   rutas del ' + DIA[dia].toLowerCase() : '') + '   ·   ' + NF(todos.length) + ' clientes   ·   ' + rutas);
      let y = topY;
      doc.setFillColor(...OSC); doc.rect(M, y, nW + cW, hh, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
      doc.text('Cliente', M + 2, y + hh - 2); doc.text('Código', M + nW + 2, y + hh - 2);
      doc.setFontSize(7);
      inds.forEach((d, k) => { const x = gx + k * col; doc.setFillColor(...(d.info ? [120, 130, 140] : k % 2 ? OSC2 : OSC)); doc.rect(x, y, col, hh, 'F'); let s = 7; while (s > 4.8 && doc.getTextWidth(d.n) > hh - 3) doc.setFontSize(s -= .2); doc.text(recortar(doc, d.n, hh - 3), x + col / 2 + 1.1, y + hh - 1.5, { angle: 90 }); doc.setFontSize(7); });
      doc.setFillColor(...ROJO); doc.rect(tx, y, tW, hh, 'F'); doc.text('Tiene', tx + tW / 2, y + hh - 5, { align: 'center' }); doc.text('de ' + real, tx + tW / 2, y + hh - 1.5, { align: 'center' });
      y += hh; doc.setFillColor(...ROJO); doc.rect(M, y, aw, 6, 'F'); doc.text('Clientes que lo tienen', M + 2, y + 4);
      tot.forEach((n, k) => doc.text(String(n), gx + k * col + col / 2, y + 4, { align: 'center' })); y += 6;
      ls.forEach(l => {
        if (l.q) {
          const g = l.q.g; doc.setFillColor(236, 230, 222); doc.rect(M, y, aw, rh, 'F');
          doc.setTextColor(...ROJO); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.8); const t = g.titulo + (l.sigue ? '  (sigue)' : ''); doc.text(t, M + 1.5, y + rh - 1.6);
          const x = M + 6 + doc.getTextWidth(t); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(...TINTA);
          doc.text(((g.dias || []).length ? 'Visita: ' + g.dias.map(d => DIA[d]).join(', ') + '   ·   ' : '') + l.q.cl.length + (l.q.cl.length === 1 ? ' cliente' : ' clientes') + '   ·   ' + NF(l.pend) + ' coberturas que faltan', x, y + rh - 1.6);
        } else {
          const q = l.x; if (l.i % 2) { doc.setFillColor(...ZEB); doc.rect(M, y, nW + cW + 0, rh, 'F'); }
          let nx = M + 1.5; if (q.t) { medalla(M + 2.6, y + rh / 2, q.t); nx = M + 5.2; }
          doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(...TINTA); doc.text(recortar(doc, q.n || '-', M + nW - nx - 1.2), nx, y + rh - 1.7);
          doc.setFontSize(6.8); doc.setTextColor(...GRIS); doc.text(String(q.c), M + nW + 1.5, y + rh - 1.7);
          inds.forEach((d, k) => {
            const x = gx + k * col, si = q.m[k] === '1', p = !si && q.p && q.p[d.k];
            doc.setFillColor(...(si ? OKF : p ? CEF : MAF)); doc.rect(x, y, col, rh, 'F');
            if (si) tilde(x + col / 2, y + rh / 2); else if (p) { doc.setFont('helvetica', 'bold'); doc.setTextColor(...CET); let s = 5; doc.setFontSize(s); const t = String(p.falta).replace(/^COCA /, ''); while (s > 3.2 && doc.getTextWidth(t) > col - .6) doc.setFontSize(s -= .2); doc.text(recortar(doc, t, col - .4), x + col / 2, y + rh / 2 + .8, { align: 'center' }); } else cruz(x + col / 2, y + rh / 2);
          });
          const h = hechos(q); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.6); doc.setTextColor(...(h === real ? OKT : h ? CET : MAT)); doc.text(String(h), tx + tW / 2, y + rh - 1.7, { align: 'center' });
        }
        doc.setDrawColor(...LINEA); doc.setLineWidth(.1); doc.line(M, y + rh, M + aw, y + rh); y += rh;
      });
      let x = M; const ly = H - 6.2;
      const ley = (dib, t) => { dib(x, ly); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...TINTA); doc.text(t, x + 5.5, H - 3); x += doc.getTextWidth(t) + 12; };
      ley((a, b) => { doc.setFillColor(...OKF); doc.rect(a, b, 4, 4, 'F'); tilde(a + 2, b + 2); }, 'Ya lo tiene');
      ley((a, b) => { doc.setFillColor(...MAF); doc.rect(a, b, 4, 4, 'F'); cruz(a + 2, b + 2); }, 'Le falta');
      if (todos.some(q => q.p)) ley((a, b) => { doc.setFillColor(...CEF); doc.rect(a, b, 4, 4, 'F'); }, 'Compró uno de los dos: dice cuál le falta');
      if (todos.some(q => q.t)) { ley((a, b) => medalla(a + 2, b + 2, 'oro'), 'Oro'); ley((a, b) => medalla(a + 2, b + 2, 'plata'), 'Plata'); }
      if (inds.some(d => d.info)) ley((a, b) => { doc.setFillColor(120, 130, 140); doc.rect(a, b, 4, 4, 'F'); }, 'Informativo (no suma)');
    });
  });
  if (pri) return null;
  numerar(c, M); return doc.output('blob');
}
