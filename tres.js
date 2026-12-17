/* Arquitecto en 3D: paséate por la casa en primera persona y cambia cosas mientras andas.
 * En el plano (x, y) pasa a ser (x, altura, y). */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const A = window.ARQ;
const $ = (s, r = document) => r.querySelector(s);
/* Tu altura (en metros, se guarda en este dispositivo): los ojos quedan 12 cm por debajo */
const leerAltura = () => { try { const v = Number(localStorage.getItem('arq.altura')); return v >= 1 && v <= 2.3 ? v : 1.74; } catch { return 1.74; } };
let ALTURA = leerAltura(), OJOS = ALTURA - 0.12;
const RADIO = 0.25, PASO = 0.45, VEL = 2.6, CORRER = 5;

let ui, ren, escena, cam, mundo, reloj, sol, corriendo = false;
const jug = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vy: 0 };
let muros = [];            // tramos de pared que no se pueden atravesar: { x1, y1, x2, y2, r, i (planta) }
const grupos = new Map();  // 'k:id' → objeto 3D (para recolocarlo sin reconstruir todo)
let elegido = null, marco = null, llevando = null;
const teclas = new Set();
const joy = { id: null, x: 0, y: 0, cx: 0, cy: 0 };
const mirar = { id: null, x: 0, y: 0, t: 0, mov: 0 };
/* Modo: 'edicion' (elegir y cambiar cosas) o 'juego' (correr, saltar, abrir puertas) */
let modo = 'juego';   // un solo modo: se juega, y con el lápiz se edita lo que apuntas
const estadoPuerta = new Map();   // id del hueco → { f: 0 cerrada … 1 abierta, obj: a dónde va }
const puertas3d = new Map();      // id del hueco → { e, piv, abre } (abatible) o { e, corre, desliz } (corredera)
let bobT = 0;
const estadoCanguro = new Map();  // id del mueble → { f: 0 cerrada … 1 abierta, obj }
const canguros3d = new Map();     // id → { e, abajo (grupo), patas: [mallas], m }
/** La cama de abajo: primero sale de lado (f 0 → 0,6) y luego sube hasta la altura de la de arriba (0,6 → 1) */
function aplicarCanguro(d) {
  const { m } = d, sale = Math.min(1, d.e.f / 0.6), sube = Math.max(0, (d.e.f - 0.6) / 0.4), alto = (0.72 - 0.3) * m.al * sube;
  const a = A.abajoDe(m);
  d.abajo.position.set(sale * a.u, alto, sale * a.v);
  d.abajo.rotation.y = -(a.r || 0) * Math.PI / 180 * sale;
  for (const p of d.patas) { const h = alto + 0.07 * m.al; p.scale.y = Math.max(0.001, h); p.position.y = (-alto + 0.07 * m.al) / 2; }
}
function puerta3d(h, datos) {
  let e = estadoPuerta.get(h.id);
  if (!e) { e = { f: 1, obj: 1 }; estadoPuerta.set(h.id, e); }   // empiezan abiertas, como en el plano
  datos.e = e; puertas3d.set(h.id, datos); aplicarPuerta(datos);
}
function aplicarPuerta(d) {
  if (d.piv) d.piv.rotation.y = d.e.f * d.abre;
  if (d.corre) d.corre.position.x = (1 - d.e.f) * d.desliz;
}
/** ¿Esa puerta cuenta como pared ahora? Solo en modo juego y si está (casi) cerrada */
const puertaCierra = id => modo === 'juego' && (estadoPuerta.get(id)?.f ?? 1) < 0.85;

/* ---------- Materiales y formas (compartidos) ---------- */
const CAJA = new THREE.BoxGeometry(1, 1, 1);
const CIL = new THREE.CylinderGeometry(0.5, 0.5, 1, 20);
const CILZ = new THREE.CylinderGeometry(0.5, 0.5, 1, 20).rotateX(Math.PI / 2);
const ESF = new THREE.SphereGeometry(0.5, 16, 12);
const FORMAS = { b: CAJA, c: CIL, cz: CILZ, s: ESF };
const mats = new Map();
function mat(color, extra = {}) {
  const k = color + JSON.stringify(extra, (key, v) => v?.isTexture ? v.uuid : v);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...extra }));
  return mats.get(k);
}
const CRISTAL = () => mat('#cfe9f5', { transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false });
const PARED = () => mat('#f3f0ea', { roughness: 0.95 }), MARCO = () => mat('#ffffff', { roughness: 0.5 }), TECHO = () => mat('#ffffff', { side: THREE.BackSide, roughness: 1, emissive: '#5e5c58' });

/* Texturas (en gris claro, que se tiñen con el color de cada suelo). 1 repetición = 1 metro. */
const texturas = {};
function textura(tipo) {
  if (texturas[tipo]) return texturas[tipo];
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), rnd = (a, b) => a + Math.random() * (b - a);
  const ruido = (n, a, b, tam = 2) => { for (let i = 0; i < n; i++) { const v = rnd(a, b) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rnd(0, N), rnd(0, N), tam, tam); } };
  if (tipo === 'parquet') {
    const fila = N / 7;   // tablas de ~14 cm de ancho
    for (let f = 0; f < 7; f++) {
      let x = -rnd(0, N / 2);
      while (x < N) {
        const largo = rnd(N * 0.45, N * 0.9), v = rnd(222, 246) | 0;
        g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, f * fila, largo, fila);
        g.strokeStyle = 'rgba(0,0,0,.05)'; g.lineWidth = 1;
        for (let k = 0; k < 6; k++) { const y = f * fila + rnd(2, fila - 2); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + largo / 3, y + rnd(-3, 3), x + largo * 2 / 3, y + rnd(-3, 3), x + largo, y + rnd(-2, 2)); g.stroke(); }
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, f * fila, 2, fila);
        x += largo;
      }
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, f * fila, N, 1.5);
    }
  } else if (tipo === 'baldosa') {
    g.fillStyle = '#eee'; g.fillRect(0, 0, N, N); ruido(4000, 215, 250, 3);
    g.fillStyle = 'rgba(0,0,0,.35)';
    for (let k = 0; k <= 3; k++) { g.fillRect(k * N / 3 - 1.5, 0, 3, N); g.fillRect(0, k * N / 3 - 1.5, N, 3); }
  } else if (tipo === 'cemento') {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, N, N); ruido(9000, 170, 240, 3); ruido(600, 140, 180, 5);
  } else if (tipo === 'terrazo') {
    g.fillStyle = '#eadfd2'; g.fillRect(0, 0, N, N);
    const cols = ['#b4614a', '#8c4537', '#d99c86', '#f6f1ec', '#a5816a', '#6b4639', '#c98a70', '#e4c2b0', '#9a9087'];
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = cols[(Math.random() * cols.length) | 0];
      const x = rnd(0, N), y = rnd(0, N), r = Math.random() < 0.85 ? rnd(1, 4) : rnd(4, 9), lados = 3 + ((Math.random() * 4) | 0);
      g.beginPath();
      for (let k = 0; k < lados; k++) { const a = k / lados * Math.PI * 2 + rnd(0, 1); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * rnd(0.6, 1.3), y + Math.sin(a) * r * rnd(0.6, 1.3)); }
      g.fill();
    }
  } else if (tipo === 'losa') {
    g.fillStyle = '#ddd'; g.fillRect(0, 0, N, N); ruido(5000, 190, 240, 4);
    g.fillStyle = 'rgba(0,0,0,.4)';
    for (let k = 0; k <= 2; k++) { g.fillRect(k * N / 2 - 2, 0, 4, N); g.fillRect(0, k * N / 2 - 2, N, 4); }
  } else if (tipo === 'espiga') {
    // Tablas a 45°, en columnas de 25 cm que cambian de sentido
    g.fillStyle = '#ddd'; g.fillRect(0, 0, N, N);
    const cw = N / 4, paso = N / 8, wp = paso / Math.SQRT2, l = cw * Math.SQRT2 + 4;
    for (let col = 0; col < 4; col++) {
      g.save(); g.beginPath(); g.rect(col * cw, 0, cw, N); g.clip();
      const ang = (col % 2 ? 1 : -1) * Math.PI / 4;
      for (let y = -paso * 2; y <= N + paso * 2; y += paso) {
        g.save(); g.translate(col * cw + cw / 2, y); g.rotate(ang);
        const v = rnd(212, 246) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(-l / 2, -wp / 2, l, wp);
        g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.5; g.strokeRect(-l / 2, -wp / 2, l, wp);
        g.restore();
      }
      g.restore();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(col * cw, 0, 1.5, N);
    }
  } else if (tipo === 'marmol') {
    g.fillStyle = '#f1f1ef'; g.fillRect(0, 0, N, N); ruido(3000, 225, 248, 3);
    for (let k = 0; k < 16; k++) {
      g.strokeStyle = `rgba(80,80,80,${rnd(0.08, 0.3)})`; g.lineWidth = rnd(0.6, 2.6);
      let x = rnd(0, N), y = rnd(0, N); g.beginPath(); g.moveTo(x, y);
      for (let p = 0; p < 6; p++) { const nx = x + rnd(-60, 120), ny = y + rnd(-60, 120); g.quadraticCurveTo(x + rnd(-40, 40), y + rnd(-40, 40), nx, ny); x = nx; y = ny; }
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, 0, N, 1); g.fillRect(0, 0, 1, N); g.fillRect(0, N / 2, N, 1); g.fillRect(N / 2, 0, 1, N);
  } else if (tipo === 'ajedrez') {
    const T = N / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = (i + j) % 2 ? 58 : 240; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * T, j * T, T, T); }
    ruido(2500, 120, 200, 2);
  } else if (tipo === 'moqueta') {
    g.fillStyle = '#d2d2d2'; g.fillRect(0, 0, N, N); ruido(45000, 165, 240, 1.5);
  } else if (tipo === 'hidraulico') {
    const T = N / 5;
    g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = i * T, y = j * T;
      g.fillStyle = '#8a8a8a';
      for (const [px, py] of [[x, y], [x + T, y], [x, y + T], [x + T, y + T]]) { g.beginPath(); g.arc(px, py, T * 0.3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#b3b3b3'; g.beginPath(); g.moveTo(x + T / 2, y + T * 0.16); g.lineTo(x + T * 0.84, y + T / 2); g.lineTo(x + T / 2, y + T * 0.84); g.lineTo(x + T * 0.16, y + T / 2); g.closePath(); g.fill();
      g.fillStyle = '#e4e4e4'; g.beginPath(); g.arc(x + T / 2, y + T / 2, T * 0.1, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let k = 0; k <= 5; k++) { g.fillRect(k * T - 1, 0, 2, N); g.fillRect(0, k * T - 1, N, 2); }
  } else if (tipo === 'cesped') {
    g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, N, N); ruido(16000, 150, 255, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texturas[tipo] = t);
}
const tipoSuelo = s => A.sueloDe(s);
const BRILLO = { baldosa: 0.45, marmol: 0.25, ajedrez: 0.4, hidraulico: 0.5, moqueta: 1 };
/* Recortar un suelo o techo por donde pasa una escalera (planos que quitan lo que queda dentro del rectángulo) */
function planosRecorte(e) {
  const q = A.esquinas(e), planos = [];
  for (let k = 0; k < 4; k++) {
    const [x1, y1] = q[k], [x2, y2] = q[(k + 1) % 4], L = Math.hypot(x2 - x1, y2 - y1) || 1;
    let nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
    const [cx, cy] = [e.x, e.y];
    if (nx * (x1 - cx) + ny * (y1 - cy) < 0) { nx = -nx; ny = -ny; }   // la normal, hacia fuera
    planos.push(new THREE.Plane(new THREE.Vector3(nx, 0, ny), -(nx * x1 + ny * y1)));
  }
  return planos;
}
const cajaDe = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
const tocan = (a, b) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];

/* ---------- Construir la casa ---------- */
const casa = () => A.casa;
const pieza = (padre, forma, x0, y0, z0, x1, y1, z1, material, ref) => {
  if (x1 - x0 < 0.002 || y1 - y0 < 0.002 || z1 - z0 < 0.002) return null;
  const m = new THREE.Mesh(forma, material);
  m.scale.set(x1 - x0, y1 - y0, z1 - z0);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (ref) m.userData.ref = ref;
  m.castShadow = !material.transparent; m.receiveShadow = true;
  padre.add(m);
  return m;
};
function liberar(o) { o.traverse(m => { if (m.geometry && m.userData.propia) m.geometry.dispose(); if (m.userData.matPropio) m.material.dispose(); }); }

function construirTodo() {
  if (mundo) { escena.remove(mundo); liberar(mundo); }
  mundo = new THREE.Group();
  escena.add(mundo);
  grupos.clear(); muros = []; puertas3d.clear(); canguros3d.clear();
  const tc = textura('cesped').clone(); tc.needsUpdate = true; tc.repeat.set(200, 200);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#6f9a52', map: tc, roughness: 1 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.02; suelo.receiveShadow = true; suelo.userData = { propia: true, matPropio: true };
  mundo.add(suelo);
  colocarSol();
  for (const w of casa().paredes) construirPared(w);
  for (const s of casa().salas) construirSala(s);
  for (const e of casa().escaleras) construirEscalera(e);
  for (const m of casa().muebles) construirMueble(m);
  if (elegido) marcar(elegido);
}
/** El sol: alto y de lado, con su caja de sombras ajustada a la casa */
function colocarSol() {
  const pts = casa().paredes.flatMap(w => [[w.x1, w.y1], [w.x2, w.y2]]);
  const [a, b, c, d] = pts.length ? cajaDe(pts) : [-5, 5, -5, 5];
  const cx = (a + b) / 2, cz = (c + d) / 2, r = Math.max(b - a, d - c) / 2 + 3, alto = plantas().reduce((s, p) => s + p.alto, 0);
  sol.position.set(cx + r * 0.6, alto + 18, cz + r * 0.9); sol.target.position.set(cx, 0, cz);
  const sc = sol.shadow.camera;
  sc.left = -r * 1.2; sc.right = r * 1.2; sc.top = r * 1.2; sc.bottom = -r * 1.2; sc.near = 1; sc.far = alto + 60;
  sc.updateProjectionMatrix();
}
function quitar(clave) { const g = grupos.get(clave); if (g) { mundo.remove(g); liberar(g); grupos.delete(clave); } }

const ladosCache = new Map();
/** Materiales de un tramo de pared: el lado de la normal (+z) y el otro (-z) con su color; los cantos, como siempre */
function matLados(cMas, cMenos) {
  if (!cMas && !cMenos) return PARED();
  const k = cMas + '|' + cMenos;
  if (!ladosCache.has(k)) { const b = PARED(); ladosCache.set(k, [b, b, b, b, cMas ? mat(cMas, { roughness: 0.95 }) : b, cMenos ? mat(cMenos, { roughness: 0.95 }) : b]); }
  return ladosCache.get(k);
}
function construirPared(w) {
  quitar('pared:' + w.id);
  muros = muros.filter(m => m.id !== w.id);
  const i = A.plantaIdx(w.p);
  if (i < 0) return;
  const b = A.base(i), alto = w.alto ?? casa().plantas[i].alto, L = A.largo(w), g = w.g;
  const MAT = w.color ? mat(w.color, { roughness: 0.95 }) : PARED();
  if (L < 0.01) return;
  const ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
  const G = new THREE.Group();
  G.position.set(w.x1, b, w.y1); G.rotation.y = -Math.atan2(uy, ux);
  const refP = { k: 'pared', id: w.id };
  const hs = casa().huecos.filter(h => h.pared === w.id).sort((a, c) => a.t - c.t);
  let x = -g / 2, solido = [], cierres = [];
  // Sin color propio, cada lado de la pared lleva el de la habitación que tiene delante (o el de la fachada)
  const salasP = casa().salas.filter(s => s.p === w.p && !s.piscina), nxp = -uy, nyp = ux;
  const colorLado = (u, sg) => {
    const d = g / 2 + 0.06, px = w.x1 + ux * u + nxp * d * sg, py = w.y1 + uy * u + nyp * d * sg;
    const s = salasP.find(s => A.dentro(px, py, s.pts));
    if (s?.colorParedes) return s.colorParedes;
    return !s || s.exterior ? (casa().fachada || null) : (casa().colorInterior || null);
  };
  const tramo = (a, c, y0, y1, ref = refP) => {
    if (w.color) return pieza(G, CAJA, a, y0, -g / 2, c, y1, g / 2, MAT, ref);
    const n = Math.max(1, Math.ceil((c - a) / 0.1)), L1 = (c - a) / n, trozos = [];
    for (let j = 0; j < n; j++) {
      const u = Math.min(L, Math.max(0, a + (j + 0.5) * L1)), cc = [colorLado(u, 1), colorLado(u, -1)], k = cc.join('|'), ult = trozos[trozos.length - 1];
      if (ult && ult.k === k) ult.e = a + (j + 1) * L1; else trozos.push({ k, cc, s: a + j * L1, e: a + (j + 1) * L1 });
    }
    for (const t of trozos) pieza(G, CAJA, t.s, y0, -g / 2, t.e, y1, g / 2, matLados(...t.cc), ref);
  };
  for (const h of hs) {
    const a = Math.max(x, h.t - h.an / 2), c = Math.min(L, h.t + h.an / 2), refH = { k: 'hueco', id: h.id };
    if (c <= a) continue;
    tramo(x, a, 0, alto);
    tramo(a, c, Math.min(alto, h.base + h.al), alto, refH);
    if (h.tipo === 'ventana') {
      tramo(a, c, 0, h.base, refH);
      const top = Math.min(alto, h.base + h.al), es = A.estiloDe(h), py = A.poyeteDe(h), b0 = h.base;
      // Poyete: una losa de piedra que sobresale 5 cm de la pared por dentro, por fuera o por los dos lados
      if (py !== 'no' && b0 > 0.05) {
        const PIEDRA = mat('#e4ded3', { roughness: 0.45 }), ld = A.ladoDentro(h);
        const z0 = py === 'ambos' ? -g / 2 - 0.05 : (py === 'dentro') === (ld > 0) ? 0 : -g / 2 - 0.05;
        const z1 = py === 'ambos' ? g / 2 + 0.05 : (py === 'dentro') === (ld > 0) ? g / 2 + 0.05 : 0;
        pieza(G, CAJA, a - 0.03, b0 - 0.03, z0, c + 0.03, b0, z1, PIEDRA, refH);
      }
      // Carpintería según el tipo
      const fm = es === 'fija' ? 0.035 : 0.05, med = (a + c) / 2;
      const marcoV = (P, x0, x1, z, grosor = 0.03) => {
        for (const [u0, u1] of [[x0, x0 + fm], [x1 - fm, x1]]) pieza(P, CAJA, u0, b0, z - grosor, u1, top, z + grosor, MARCO(), refH);
        pieza(P, CAJA, x0, b0, z - grosor, x1, b0 + fm, z + grosor, MARCO(), refH);
        pieza(P, CAJA, x0, top - fm, z - grosor, x1, top, z + grosor, MARCO(), refH);
        pieza(P, CAJA, x0 + fm, b0 + fm, z - 0.006, x1 - fm, top - fm, z + 0.006, CRISTAL(), refH);
      };
      const MANILLA = mat('#c8c8c8', { metalness: 0.6, roughness: 0.3 }), ym = (b0 + top) / 2;
      if (es === 'corredera') {
        marcoV(G, a, med + 0.03, -0.022, 0.018); marcoV(G, med - 0.03, c, 0.022, 0.018);
        for (const s of [-1, 1]) pieza(G, CAJA, med - 0.012, ym - 0.06, s * 0.045, med + 0.012, ym + 0.06, s * 0.05, MANILLA, refH);
      } else {
        marcoV(G, a, c, 0);
        if (es === 'dos') {
          pieza(G, CAJA, med - 0.025, b0, -0.03, med + 0.025, top, 0.03, MARCO(), refH);
          for (const s of [-1, 1]) pieza(G, CAJA, med - 0.01, ym - 0.07, s * 0.03, med + 0.01, ym + 0.07, s * 0.045, MANILLA, refH);
        }
        if (es === 'una') for (const s of [-1, 1]) pieza(G, CAJA, c - fm - 0.03, ym - 0.07, s * 0.03, c - fm - 0.01, ym + 0.07, s * 0.045, MANILLA, refH);
      }
      solido.push([x, c]);
    } else {
      solido.push([x, a]);
      const top = Math.min(alto, h.base + h.al);
      // Marco de la puerta o del paso
      const mc = A.marcoDe(h);
      for (const [x0, x1] of [[a, a + mc], [c - mc, c]]) pieza(G, CAJA, x0, 0, -g / 2 - 0.01, x1, top, g / 2 + 0.01, MARCO(), refH);
      pieza(G, CAJA, a, top - Math.min(mc, 0.06), -g / 2 - 0.01, c, top, g / 2 + 0.01, MARCO(), refH);
      if (h.tipo === 'corredera' || h.tipo === 'puerta') {
        const toque = pieza(G, CAJA, a, 0, -g / 2, c, top, g / 2, MARCO(), refH);
        toque.layers.set(1); toque.castShadow = toque.receiveShadow = false;
      }
      if (h.tipo === 'corredera') {
        const medio = (a + c) / 2, hoja = (P, x0, x1, z) => {
          for (const [u0, u1] of [[x0, x0 + 0.05], [x1 - 0.05, x1]]) pieza(P, CAJA, u0, 0, z - 0.025, u1, top - 0.04, z + 0.025, MARCO(), refH);
          pieza(P, CAJA, x0, 0, z - 0.025, x1, 0.06, z + 0.025, MARCO(), refH);
          pieza(P, CAJA, x0, top - 0.1, z - 0.025, x1, top - 0.04, z + 0.025, MARCO(), refH);
          pieza(P, CAJA, x0 + 0.05, 0.06, z - 0.006, x1 - 0.05, top - 0.1, z + 0.006, CRISTAL(), refH);
        };
        hoja(G, a + 0.04, medio + 0.03, -0.03);       // la fija
        const corre = new THREE.Group(); G.add(corre);
        hoja(corre, a + 0.08, medio + 0.07, 0.03);    // la que se abre (abierta: encima de la fija)
        puerta3d(h, { corre, desliz: (c - 0.04) - (medio + 0.07) });
        solido.push([a, medio]);                      // la mitad fija no se puede atravesar
        cierres.push({ id: h.id, s: medio, e: c });
      }
      if (h.tipo === 'puerta') {
        // La hoja gira sobre la bisagra; abierta queda contra la pared, hacia su lado (como en el plano)
        const dir = h.inv ? -1 : 1, lado = h.lado || 1, largoH = h.an - 2 * mc;
        const piv = new THREE.Group(); piv.position.set(h.inv ? c - mc : a + mc, 0, 0); G.add(piv);
        pieza(piv, CAJA, dir > 0 ? 0 : -largoH, 0.01, -0.02, dir > 0 ? largoH : 0, top - Math.min(mc, 0.06) - 0.005, 0.02, mat('#a7774a', { roughness: 0.6 }), refH);
        const xp = dir * (largoH - 0.09);
        for (const z of [0.02, -0.07]) pieza(piv, CAJA, xp - 0.05, 1, z, xp + 0.05, 1.03, z + 0.05, mat('#c8c8c8', { metalness: 0.6, roughness: 0.3 }), refH);
        puerta3d(h, { piv, abre: -lado * dir * Math.PI / 2 });
        cierres.push({ id: h.id, s: a, e: c });
      }
    }
    x = c;
  }
  tramo(x, L + g / 2, 0, alto);
  solido.push([x, L + g / 2]);
  // Rodapiés (por los dos lados, donde la pared llega al suelo)
  const ROD = mat('#ffffff', { roughness: 0.6 });
  let xs = -g / 2;
  for (const h of hs) {
    const a = Math.max(xs, h.t - h.an / 2), c = Math.min(L, h.t + h.an / 2);
    if (c <= a) continue;
    if (h.tipo !== 'ventana' || h.base < 0.1) { for (const sg of [1, -1]) pieza(G, CAJA, xs, 0, sg > 0 ? g / 2 : -g / 2 - 0.012, a, 0.08, sg > 0 ? g / 2 + 0.012 : -g / 2, ROD); xs = c; }
  }
  for (const sg of [1, -1]) pieza(G, CAJA, xs, 0, sg > 0 ? g / 2 : -g / 2 - 0.012, L + g / 2, 0.08, sg > 0 ? g / 2 + 0.012 : -g / 2, ROD);
  grupos.set('pared:' + w.id, G);
  mundo.add(G);
  for (const [s, e] of solido) if (e - s > 0.01) muros.push({ id: w.id, i, x1: w.x1 + ux * s, y1: w.y1 + uy * s, x2: w.x1 + ux * e, y2: w.y1 + uy * e, r: g / 2 });
  // Las puertas: hacen de pared solo cuando están cerradas (en modo juego)
  for (const q of cierres) muros.push({ id: w.id, puerta: q.id, i, x1: w.x1 + ux * q.s, y1: w.y1 + uy * q.s, x2: w.x1 + ux * q.e, y2: w.y1 + uy * q.e, r: 0.03 });
}

function formaDe(pts, agujeros = []) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
  for (const h of agujeros) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, -y))));
  return s;
}
function construirSala(s) {
  quitar('sala:' + s.id);
  const i = A.plantaIdx(s.p);
  if (i < 0) return;
  const b = A.base(i), alto = casa().plantas[i].alto;
  const debajo = casa().plantas[i - 1], ref = { k: 'sala', id: s.id };
  // El hueco de las escaleras: en el suelo, las que suben desde abajo; en el techo, las que suben desde esta planta.
  // La primera que toque la sala se recorta con planos (aunque se salga un poco de la sala); el resto, como agujero.
  const caja = cajaDe(s.pts);
  const quePisan = es => es.filter(e => tocan(cajaDe(A.esquinas(e)), caja));
  const separar = es => {
    const [primera, ...resto] = es;
    return { recorte: primera ? planosRecorte(primera) : null, agujeros: resto.filter(e => A.esquinas(e).every(([x, y]) => A.dentro(x, y, s.pts))).map(e => A.esquinas(e)) };
  };
  const enSuelo = separar(debajo ? quePisan(casa().escaleras.filter(e => e.p === debajo.id)) : []);
  const enTecho = separar(quePisan(casa().escaleras.filter(e => e.p === s.p)));
  const conRecorte = (m, planos) => { if (!planos) return m; const c = m.clone(); c.clippingPlanes = planos; c.clipIntersection = true; return c; };
  const G = new THREE.Group();
  muros = muros.filter(m => m.id !== s.id);
  if (s.piscina) { construirPiscina(s, G, b, i); grupos.set('sala:' + s.id, G); mundo.add(G); return; }
  if (s.relleno && b > 0) {   // el terreno: un bloque macizo desde el suelo de la calle hasta esta planta
    const ge = new THREE.ExtrudeGeometry(formaDe(s.pts), { depth: b, bevelEnabled: false });
    const t = new THREE.Mesh(ge, mat('#e2cf8f', { roughness: 0.95 }));
    t.rotation.x = -Math.PI / 2; t.castShadow = t.receiveShadow = true; t.userData.propia = true;
    G.add(t);
  }
  const tex = textura(tipoSuelo(s));
  const gs = new THREE.ShapeGeometry(formaDe(s.pts, enSuelo.agujeros));
  // Las coordenadas de la forma están en metros: la textura se repite cada metro (y -y para que no salga al revés)
  const mPiso = conRecorte(mat(s.color, { map: tex, roughness: BRILLO[tipoSuelo(s)] ?? 0.7 }), enSuelo.recorte);
  const piso = new THREE.Mesh(gs, mPiso);
  piso.rotation.x = -Math.PI / 2; piso.position.y = b + 0.003; piso.receiveShadow = true;
  piso.userData = { ref, propia: true, matPropio: !!enSuelo.recorte };
  const gt = new THREE.ShapeGeometry(formaDe(s.pts, enTecho.agujeros));
  const techo = new THREE.Mesh(gt, conRecorte(s.techo ? mat(s.techo, { side: THREE.BackSide, roughness: 1, emissive: '#3a3936' }) : TECHO(), enTecho.recorte));
  techo.rotation.x = -Math.PI / 2; techo.position.y = b + alto - 0.003;
  techo.userData = { propia: true, matPropio: !!enTecho.recorte };
  G.add(piso);
  if (!s.exterior) G.add(techo); else gt.dispose();
  grupos.set('sala:' + s.id, G);
  mundo.add(G);
}
/** Piscina: vaso de gresite azul, borde de piedra, agua y el bloque de tierra debajo. No se puede entrar (es un hueco). */
function construirPiscina(s, G, b, i) {
  const [x0, x1, y0, y1] = cajaDe(s.pts), prof = Math.min(s.prof || 1.5, Math.max(0.5, b - 0.05));
  const GRES = mat('#4aa3cf', { map: textura('baldosa'), roughness: 0.35 }), PIEDRA = mat('#ece6dc', { roughness: 0.8 });
  if (b - prof > 0.01) pieza(G, CAJA, x0, 0, y0, x1, b - prof, y1, mat('#e2cf8f', { roughness: 0.95 }));
  pieza(G, CAJA, x0, b - prof, y0, x1, b - prof + 0.02, y1, GRES);
  pieza(G, CAJA, x0, b - prof, y0, x0 + 0.02, b, y1, GRES); pieza(G, CAJA, x1 - 0.02, b - prof, y0, x1, b, y1, GRES);
  pieza(G, CAJA, x0, b - prof, y0, x1, b, y0 + 0.02, GRES); pieza(G, CAJA, x0, b - prof, y1 - 0.02, x1, b, y1, GRES);
  // Borde (piedra de coronación)
  const r = 0.3;
  pieza(G, CAJA, x0 - r, b, y0 - r, x1 + r, b + 0.04, y0, PIEDRA); pieza(G, CAJA, x0 - r, b, y1, x1 + r, b + 0.04, y1 + r, PIEDRA);
  pieza(G, CAJA, x0 - r, b, y0, x0, b + 0.04, y1, PIEDRA); pieza(G, CAJA, x1, b, y0, x1 + r, b + 0.04, y1, PIEDRA);
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshStandardMaterial({ color: '#2f9fd0', transparent: true, opacity: 0.62, roughness: 0.05, metalness: 0.1 }));
  agua.rotation.x = -Math.PI / 2; agua.position.set((x0 + x1) / 2, b - 0.14, (y0 + y1) / 2);
  agua.userData = { ref: { k: 'sala', id: s.id }, propia: true, matPropio: true };
  G.add(agua);
  // Que no se pueda caer dentro: el borde hace de pared baja
  for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) muros.push({ id: s.id, i, x1: ax, y1: ay, x2: bx, y2: by, r: 0.02 });
}
function construirEscalera(e) {
  quitar('escalera:' + e.id);
  const i = A.plantaIdx(e.p);
  if (i < 0) return;
  const b = A.base(i), alto = casa().plantas[i].alto, n = Math.max(2, Math.round(alto / 0.18)), ref = { k: 'escalera', id: e.id };
  const G = new THREE.Group();
  G.position.set(e.x, b, e.y); G.rotation.y = -e.rot * Math.PI / 180;
  const MAD = mat('#a0764c'), LOSA = mat('#e9e4da');
  /** Un tramo: de v0 a v1 (puede ir hacia atrás), entre u0 y u1, subiendo de h0 a h1. Peldaños con una losa debajo
   *  (no macizos), para que quepa otro tramo por debajo. */
  const tramo = (u0, u1, v0, v1, h0, h1) => {
    const m = Math.max(2, Math.round((h1 - h0) / 0.18)), dv = (v1 - v0) / m;
    for (let k = 0; k < m; k++) {
      const top = h0 + (k + 1) * (h1 - h0) / m, a = v0 + k * dv, c = v0 + (k + 1) * dv + Math.sign(dv) * 0.02;
      pieza(G, CAJA, u0, top - 0.05, Math.min(a, c), u1, top, Math.max(a, c), MAD, ref);
      pieza(G, CAJA, u0, Math.max(h0, top - 0.32), Math.min(a, c), u1, top - 0.05, Math.max(a, c), LOSA, ref);
    }
  };
  if (e.forma === 'u') {
    const s1 = A.ladoPrimero(e), R = A.rellanoDe(e), L = e.fo - R, v0 = -e.fo / 2, mitad = alto / 2;
    const [a0, a1] = s1 < 0 ? [-e.an / 2, -0.03] : [0.03, e.an / 2], [b0, b1] = s1 < 0 ? [0.03, e.an / 2] : [-e.an / 2, -0.03];
    tramo(a0, a1, v0, v0 + L, 0, mitad);
    pieza(G, CAJA, -e.an / 2, mitad - 0.3, v0 + L, e.an / 2, mitad, e.fo / 2, LOSA, ref);
    pieza(G, CAJA, -e.an / 2, mitad - 0.05, v0 + L, e.an / 2, mitad, e.fo / 2, MAD, ref);
    tramo(b0, b1, v0 + L, v0, mitad, alto);
    // Muro entre los dos tramos (hasta el rellano) y su barandilla
    pieza(G, CAJA, -0.03, 0, v0, 0.03, mitad + 0.9, v0 + L, LOSA, ref);
  } else {
    tramo(-e.an / 2, e.an / 2, -e.fo / 2, e.fo / 2, 0, alto);
    // Barandilla a un lado
    const bar = new THREE.Mesh(CAJA, mat('#555')), lg = Math.hypot(e.fo, alto);
    bar.scale.set(0.04, 0.05, lg); bar.position.set(e.an / 2 - 0.03, alto / 2 + 0.9, 0); bar.rotation.x = -Math.atan2(alto, e.fo);
    bar.userData.ref = ref; G.add(bar);
  }
  grupos.set('escalera:' + e.id, G);
  mundo.add(G);
}
function construirMueble(m) {
  quitar('mueble:' + m.id);
  const i = A.plantaIdx(m.p);
  if (i < 0) return;
  const C = A.CATALOGO[m.tipo] || A.CATALOGO.bloque, ref = { k: 'mueble', id: m.id };
  const G = new THREE.Group();
  G.position.set(m.x, A.base(i), m.y); G.rotation.y = -m.rot * Math.PI / 180;
  const poner = (P, piezas) => { for (const [f, x0, y0, z0, x1, y1, z1, c] of piezas) {
    const material = c === 'm' ? mat(m.color) : c === 't' ? mat(m.color2 || C.c2 || m.color) : c === 'cristal' ? CRISTAL()
      : c === 'vidrio' ? mat('#a9d6e0', { transparent: true, opacity: 0.5, roughness: 0.05 }) : mat(c);
    pieza(P, FORMAS[f], (x0 - 0.5) * m.an, y0 * m.al, (z0 - 0.5) * m.fo, (x1 - 0.5) * m.an, y1 * m.al, (z1 - 0.5) * m.fo, material, ref);
  } };
  poner(G, A.piezasDe(m));
  if (C.abajo) {   // cama canguro: la de abajo va en su propio grupo, con patas que crecen al subir
    const abajo = new THREE.Group(); G.add(abajo);
    poner(abajo, C.abajo);
    const patas = [];
    for (const [u, z] of [[0.05, 0.04], [0.95, 0.04], [0.05, 0.96], [0.95, 0.96]]) {
      const p = pieza(abajo, CAJA, (u - 0.5) * m.an - 0.025, 0, (z - 0.5) * m.fo - 0.025, (u - 0.5) * m.an + 0.025, 1, (z - 0.5) * m.fo + 0.025, mat('#555'), ref);
      patas.push(p);
    }
    let e = estadoCanguro.get(m.id);
    if (!e) { e = { f: m.abierta ? 1 : 0 }; estadoCanguro.set(m.id, e); }
    e.obj = m.abierta ? 1 : 0;
    const d = { e, abajo, patas, m };
    canguros3d.set(m.id, d); aplicarCanguro(d);
  }
  grupos.set('mueble:' + m.id, G);
  mundo.add(G);
}
function reconstruir(sel) {
  const o = A.casa[{ pared: 'paredes', hueco: 'huecos', sala: 'salas', mueble: 'muebles', escalera: 'escaleras' }[sel.k]]?.find(x => x.id === sel.id);
  if (!o) return construirTodo();
  if (sel.k === 'mueble') construirMueble(o);
  else if (sel.k === 'hueco') construirPared(A.paredDe(o));
  else if (sel.k === 'pared') construirPared(o);
  else if (sel.k === 'sala') construirSala(o);
  else construirTodo();
  if (elegido) marcar(elegido);
}

/* ---------- Andar: suelo, choques ---------- */
const plantas = () => casa().plantas;
/** Altura del suelo bajo (x, y) para alguien con los pies a la altura «pies» */
function sueloEn(x, y, pies) {
  let mejor = -Infinity;
  plantas().forEach((pl, i) => {
    const b = A.base(i);
    if (b <= pies + PASO) {
      let hay = i === 0;
      if (!hay) hay = casa().salas.some(s => s.p === pl.id && !s.piscina && A.dentro(x, y, s.pts)) && !casa().escaleras.some(e => e.p === plantas()[i - 1].id && A.enRect(e, x, y));
      if (hay) mejor = Math.max(mejor, b);
    }
    for (const e of casa().escaleras) {
      if (e.p !== pl.id) continue;
      const f = A.fracEscalera(e, x, y);
      if (f == null) continue;
      const h = b + f * pl.alto;
      if (h <= pies + PASO) mejor = Math.max(mejor, h);
    }
  });
  return mejor === -Infinity ? 0 : mejor;
}
const plantaEn = pies => { let r = 0; plantas().forEach((p, i) => { if (A.base(i) - 0.3 <= pies) r = i; }); return r; };
function empujar(px, py, qx, qy, R) {
  const dx = px - qx, dy = py - qy, d = Math.hypot(dx, dy);
  if (d >= R || d < 1e-6) return null;
  return [qx + dx / d * R, qy + dy / d * R];
}
function chocar(x, y, pies) {
  const i = plantaEn(pies);
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    for (const o of casa().muebles.flatMap(m => (canguros3d.get(m.id)?.e.f ?? 0) > 0.5 ? [m, { ...m, ...A.xyCanguro(m) }] : [m])) {
      if (A.plantaIdx(o.p) !== i) continue;
      if (o.al < 0.25 || o === llevando?.o) continue;
      let [u, v] = A.aLocal(o, x, y);
      if (Math.abs(u) > o.an / 2 + RADIO || Math.abs(v) > o.fo / 2 + RADIO) continue;
      const qu = Math.max(-o.an / 2, Math.min(o.an / 2, u)), qv = Math.max(-o.fo / 2, Math.min(o.fo / 2, v));
      if (qu === u && qv === v) { // Dentro: sale por el lado más cercano
        const pu = o.an / 2 - Math.abs(u), pv = o.fo / 2 - Math.abs(v);
        if (pu < pv) u = Math.sign(u || 1) * (o.an / 2 + RADIO); else v = Math.sign(v || 1) * (o.fo / 2 + RADIO);
      } else {
        const r = empujar(u, v, qu, qv, RADIO);
        if (!r) continue;
        [u, v] = r;
      }
      [x, y] = A.deLocal(o, u, v);
    }
    // Las paredes, lo último: mandan sobre todo lo demás
    for (const m of muros) {
      if (m.i !== i || (m.puerta && !puertaCierra(m.puerta))) continue;
      const p = A.proyectar(x, y, m.x1, m.y1, m.x2, m.y2), r = empujar(x, y, p.qx, p.qy, RADIO + m.r);
      if (r) [x, y] = r;
    }
  }
  return [x, y];
}
/** Las escaleras: no se puede meter el cuerpo donde el peldaño está más alto que un escalón (los lados, el otro tramo)
 *  ni caer al hueco desde arriba */
function chocaEscalera(x, y, pies) {
  const pruebas = [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]];
  let dentroDeAlguna = false;
  for (const e of casa().escaleras) {
    const i = A.plantaIdx(e.p);
    if (i < 0) continue;
    const b = A.base(i), alto = plantas()[i].alto;
    for (const [dx, dy] of pruebas) {
      const f = A.fracEscalera(e, x + dx, y + dy);
      if (f == null) continue;
      if (!dx && !dy) dentroDeAlguna = true;
      const h = b + f * alto;
      // Choca con el escalón (o la losa de debajo) que te quedaría a la altura del cuerpo
      if (h > pies + PASO && h - 0.35 < pies + ALTURA) return true;
    }
  }
  return dentroDeAlguna && sueloEn(x, y, pies) < pies - PASO;
}
/** ¿El paso de A a B atraviesa alguna pared? (entonces no se da) */
function cruzaMuro(ax, ay, bx, by, pies) {
  const i = plantaEn(pies), dx = bx - ax, dy = by - ay;
  for (const m of muros) {
    if (m.i !== i || (m.puerta && !puertaCierra(m.puerta))) continue;
    const ex = m.x2 - m.x1, ey = m.y2 - m.y1, den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((m.x1 - ax) * ey - (m.y1 - ay) * ex) / den, u = ((m.x1 - ax) * dy - (m.y1 - ay) * dx) / den;
    if (t > 0 && t <= 1 && u >= 0 && u <= 1) return true;
  }
  return false;
}

/* ---------- Bucle ---------- */
paso.n = 0;
function paso() {
  if (!corriendo) return;
  requestAnimationFrame(paso);
  const dt = Math.min(0.05, reloj.getDelta());
  // Entrada: teclado o joystick
  let fw = 0, st = 0;
  if (teclas.has('w') || teclas.has('arrowup')) fw += 1;
  if (teclas.has('s') || teclas.has('arrowdown')) fw -= 1;
  if (teclas.has('d') || teclas.has('arrowright')) st += 1;
  if (teclas.has('a') || teclas.has('arrowleft')) st -= 1;
  if (joy.id != null) { st += joy.x; fw -= joy.y; }
  const n = Math.hypot(fw, st);
  if (n > 1) { fw /= n; st /= n; }
  const vel = (teclas.has('shift') || (joy.id != null && Math.hypot(joy.x, joy.y) > 0.95) ? CORRER : VEL) * dt;
  if (fw || st) {
    const s = Math.sin(jug.yaw), c = Math.cos(jug.yaw);
    const nx = jug.x + (-s * fw + c * st) * vel, ny = jug.z + (-c * fw - s * st) * vel;
    const [cx, cy] = chocar(nx, ny, jug.y);
    // Si no se puede ir ahí, se intenta resbalar a lo largo (solo en x o solo en y)
    for (const [px, py] of [[cx, cy], [cx, jug.z], [jug.x, cy]]) {
      if ((px === jug.x && py === jug.z) || cruzaMuro(jug.x, jug.z, px, py, jug.y) || chocaEscalera(px, py, jug.y)) continue;
      [jug.x, jug.z] = [px, py];
      break;
    }
  }
  // Gravedad y escalones
  const sue = sueloEn(jug.x, jug.z, jug.y);
  // Pegado al suelo al bajar escalones (si no vienes cayendo); si el bajón es grande, cae
  if (jug.vy <= 0 && sue >= jug.y - (jug.vy === 0 ? PASO : 0)) { jug.y = sue; jug.vy = 0; }
  else { jug.vy -= 9.8 * dt; jug.y = Math.max(sue, jug.y + jug.vy * dt); if (jug.y === sue) jug.vy = 0; }
  cam.position.set(jug.x, jug.y + OJOS, jug.z);
  cam.rotation.set(jug.pitch, jug.yaw, 0, 'YXZ');
  if (llevando) llevar();
  if (marco) marco.update();
  // Puertas: se mueven poco a poco hacia donde van
  for (const d of puertas3d.values()) {
    if (d.e.f === d.e.obj) continue;
    d.e.f = d.e.obj > d.e.f ? Math.min(d.e.obj, d.e.f + dt * 2.2) : Math.max(d.e.obj, d.e.f - dt * 2.2);
    aplicarPuerta(d);
  }
  for (const d of canguros3d.values()) {
    if (d.e.f === d.e.obj) continue;
    d.e.f = d.e.obj > d.e.f ? Math.min(d.e.obj, d.e.f + dt * 1.2) : Math.max(d.e.obj, d.e.f - dt * 1.2);
    aplicarCanguro(d);
  }
  // Balanceo de la cabeza al andar (modo juego)
  if (modo === 'juego' && (fw || st) && jug.vy === 0) bobT += dt * (vel / dt) * 3.2; else bobT *= 0.9;
  cam.position.y += modo === 'juego' ? Math.sin(bobT) * 0.035 : 0;
  if (modo === 'juego' && !A.TACTIL && !(paso.n % 6)) pistaPuerta();
  if (!(++paso.n % 15)) botonesHistoria3d();
  const pl = plantas()[plantaEn(jug.y)];
  if (ui.info.dataset.p !== pl.id) { ui.info.dataset.p = pl.id; ui.info.textContent = pl.nombre; }
  ren.render(escena, cam);
}

/* ---------- Modo juego: usar puertas y saltar ---------- */
/** Lo que se puede usar donde apuntas: una puerta o una cama canguro */
function puertaApuntada(nx = 0, ny = 0) {
  const s = apuntar(nx, ny, 3, true);
  if (s?.k === 'hueco' && puertas3d.has(s.id)) return puertas3d.get(s.id);
  if (s?.k === 'mueble' && canguros3d.has(s.id)) return canguros3d.get(s.id);
  return null;
}
function usar(nx = 0, ny = 0) {
  const d = puertaApuntada(nx, ny);
  if (!d) return false;
  d.e.obj = d.e.obj > 0.5 ? 0 : 1;
  if (d.m) { d.m.abierta = d.e.obj > 0.5; A.guardar(); }   // la cama se queda como la dejes
  return true;
}
function pistaPuerta() {
  const d = document.pointerLockElement && puertaApuntada();
  ui.pista.hidden = !d;
  if (d) ui.pista.textContent = `E · ${d.e.obj > 0.5 ? 'Cerrar' : 'Abrir'}${d.m ? ' la cama' : ''}`;
}
function saltar() {
  if (modo !== 'juego' || jug.vy !== 0 || sueloEn(jug.x, jug.z, jug.y) < jug.y - 0.01) return;
  jug.vy = 4.3;
}
function ponerModo() {
  ui.raiz.classList.add('modo-juego');
  ui.ayuda.innerHTML = '<b>Haz clic para jugar</b>WASD: andar · Mayús: correr · Espacio: saltar · Ratón: mirar<br>E o clic: abrir y cerrar · F o clic derecho: ✏️ editar lo que miras · Esc: soltar el ratón';
  ui.pista.hidden = true;
}
/** El lápiz: abre el panel de lo que hay en la cruz */
function editarApuntado() {
  const s = apuntar();
  if (!s) return A.toast('Apunta a algo con la cruz');
  if (A.bloqueado() && s.k === 'escalera') return A.toast('🔒 Las escaleras están bloqueadas');
  ctx.punto = s.punto; elegir(s);
}

/* ---------- Elegir y cambiar cosas ---------- */
const rayo = new THREE.Raycaster();
function apuntar(nx = 0, ny = 0, lejos = 14, huecos = false) {
  rayo.setFromCamera(new THREE.Vector2(nx, ny), cam);
  rayo.far = lejos;
  if (huecos) rayo.layers.enable(1); else rayo.layers.disable(1);
  for (const hit of rayo.intersectObjects(mundo.children, true)) {
    let o = hit.object;
    while (o && !o.userData.ref) o = o.parent;
    if (o?.userData.ref) return { ...o.userData.ref, punto: hit.point };
  }
  return null;
}
function marcar(s) {
  if (marco) { escena.remove(marco); marco.dispose?.(); marco = null; }
  let objetivo = s && grupos.get(s.k + ':' + s.id);
  if (s?.k === 'hueco') { const h = A.casa.huecos.find(x => x.id === s.id); objetivo = h && grupos.get('pared:' + h.pared); }
  if (!objetivo) return;
  marco = new THREE.BoxHelper(objetivo, 0x3b82f6);
  escena.add(marco);
}
const ctx = {
  sel: null,
  alCambiar(que) {
    if (que === 'cerrar' || que === 'borrado') { construirTodo(); cerrarPanel(); return; }
    if (que === 'nuevo') construirTodo(); else reconstruir(ctx.sel);
    elegido = ctx.sel; marcar(elegido); pintarPanel3d();
  },
};
function elegir(s) {
  if (!s) return;
  ctx.sel = { k: s.k, id: s.id };
  elegido = ctx.sel;
  marcar(elegido);
  pintarPanel3d();
  if (document.pointerLockElement) document.exitPointerLock();
}
function pintarPanel3d() {
  const p = ui.panel;
  const puede = ['mueble', 'hueco', 'escalera'].includes(ctx.sel?.k);
  const mueble = ctx.sel?.k === 'mueble' && A.casa.muebles.find(x => x.id === ctx.sel.id);
  const extra = `<div class="panel-btns">${puede ? '<button type="button" class="btn primario" data-llevar>✋ Mover con la vista</button>' : ''}
    ${mueble?.tipo === 'cama-canguro' && mueble.abierta ? '<button type="button" class="btn" data-llevar-abajo>✋ Mover la cama de abajo</button>' : ''}
    ${ctx.sel?.k === 'pared' ? '<button type="button" class="btn" data-poner="ventana">+ 🪟 Aquí</button><button type="button" class="btn" data-poner="puerta">+ 🚪 Aquí</button>' : ''}</div>`;
  const html = A.panelHTML(ctx, extra);
  if (!html) return cerrarPanel();
  p.innerHTML = html; p.hidden = false;
  A.enlazarPanel(p, ctx);
  const ll = $('[data-llevar]', p);
  if (ll) ll.onclick = () => empezarLlevar(ctx.sel);
  const lla = $('[data-llevar-abajo]', p);
  if (lla) lla.onclick = () => { const d = canguros3d.get(ctx.sel.id); if (d) { d.e.f = d.e.obj = 1; } empezarLlevar({ k: 'canguro', id: ctx.sel.id }); };
  for (const b of p.querySelectorAll('[data-poner]')) b.onclick = () => {
    const w = A.casa.paredes.find(x => x.id === ctx.sel.id), pt = ctx.punto || cam.position;
    A.antes();
    const h = A.crearHueco(b.dataset.poner, pt.x, pt.z, w);
    if (!h) return;
    A.guardar(); ctx.sel = { k: 'hueco', id: h.id }; ctx.alCambiar('nuevo');
  };
  ui.ayuda.hidden = true;
}
function cerrarPanel() {
  ctx.sel = null; elegido = null; marcar(null);
  ui.panel.hidden = true; ui.panel.innerHTML = '';
  ui.ayuda.hidden = A.TACTIL || !!document.pointerLockElement || !!llevando;
}

/* Llevar algo con la vista: va a donde miras */
function empezarLlevar(s, nuevo = false) {
  const o = A.casa[{ mueble: 'muebles', hueco: 'huecos', escalera: 'escaleras', canguro: 'muebles' }[s.k]].find(x => x.id === s.id);
  if (!o) return;
  if (!nuevo) A.antes();
  llevando = { k: s.k, o };
  ui.panel.hidden = true; ui.llevar.hidden = false; ui.ayuda.hidden = true;
  $('[data-giro="-15"]', ui.llevar).hidden = $('[data-giro="15"]', ui.llevar).hidden = s.k === 'hueco';
  if (!A.TACTIL) ui.canvas.requestPointerLock?.()?.catch?.(() => {});
}
const plano = new THREE.Plane(), corte = new THREE.Vector3();
function llevar() {
  const { k, o } = llevando;
  rayo.setFromCamera(new THREE.Vector2(0, 0), cam);
  if (k === 'hueco') {
    const w = A.paredDe(o), L = A.largo(w), i = A.plantaIdx(w.p);
    const n = new THREE.Vector3(-(w.y2 - w.y1) / L, 0, (w.x2 - w.x1) / L);
    plano.setFromNormalAndCoplanarPoint(n, new THREE.Vector3(w.x1, A.base(i), w.y1));
    if (!rayo.ray.intersectPlane(plano, corte)) return;
    const t = A.redondear(Math.max(o.an / 2, Math.min(L - o.an / 2, A.proyectar(corte.x, corte.z, w.x1, w.y1, w.x2, w.y2).tc * L)), 0.05);
    if (t !== o.t) { o.t = t; construirPared(w); }
    return;
  }
  const i = plantaEn(jug.y), b = A.base(i);
  plano.set(new THREE.Vector3(0, 1, 0), -b);
  let x, y;
  if (rayo.ray.intersectPlane(plano, corte) && corte.distanceTo(cam.position) < 7) { x = corte.x; y = corte.z; }
  else { x = jug.x - Math.sin(jug.yaw) * 2; y = jug.z - Math.cos(jug.yaw) * 2; }
  // No atraviesa paredes: se queda delante de la primera que haya entre tú y donde miras
  const dx = x - jug.x, dy = y - jug.z, d = Math.hypot(dx, dy);
  if (d > 0.01) {
    let tMin = 1;
    for (const m of muros) {
      if (m.i !== i || (m.puerta && !puertaCierra(m.puerta))) continue;
      const ex = m.x2 - m.x1, ey = m.y2 - m.y1, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((m.x1 - jug.x) * ey - (m.y1 - jug.z) * ex) / den, u = ((m.x1 - jug.x) * dy - (m.y1 - jug.z) * dx) / den;
      if (t > 0 && t < tMin && u >= -0.02 && u <= 1.02) tMin = t;
    }
    if (tMin < 1) {
      const atras = Math.max(o.an, o.fo) / 2 + 0.12, s = Math.max(0.3, tMin * d - atras);
      x = jug.x + dx / d * s; y = jug.z + dy / d * s;
    }
  }
  if (k === 'canguro') {   // la cama de abajo: su sitio respecto a la de arriba
    const [u, v] = A.aLocal(o, x, y);
    o.abajo = { u: A.redondear(u, 0.05), v: A.redondear(v, 0.05), r: A.abajoDe(o).r || 0 };
    const d = canguros3d.get(o.id);
    if (d) aplicarCanguro(d);
    return;
  }
  o.x =A.redondear(x, 0.05); o.y = A.redondear(y, 0.05); o.p = plantas()[i].id;
  const g = grupos.get(k + ':' + o.id);
  if (g) g.position.set(o.x, b, o.y);
}
function girarLlevado(g) {
  if (!llevando || llevando.k === 'hueco') return;
  if (llevando.k === 'canguro') {
    const a = A.abajoDe(llevando.o);
    llevando.o.abajo = { ...a, r: (((a.r || 0) + g) % 360 + 360) % 360 };
    const d = canguros3d.get(llevando.o.id);
    if (d) aplicarCanguro(d);
    return;
  }
  llevando.o.rot = ((llevando.o.rot + g) % 360 + 360) % 360;
  const gr = grupos.get(llevando.k + ':' + llevando.o.id);
  if (gr) gr.rotation.y = -llevando.o.rot * Math.PI / 180;
}
function soltarLlevado() {
  if (!llevando) return;
  const s = { k: llevando.k === 'canguro' ? 'mueble' : llevando.k, id: llevando.o.id };
  llevando = null; ui.llevar.hidden = true;
  A.guardar(); construirTodo();
  elegir(s);
}

/** Deshacer o rehacer desde el 3D: se vuelve a construir la casa tal como quedó */
function historia(f) {
  if (llevando) { llevando = null; ui.llevar.hidden = true; }
  f();
  cerrarPanel(); construirTodo(); botonesHistoria3d();
}
function botonesHistoria3d() {
  const [a, b] = A.hayHistoria();
  $('#deshacer3d').disabled = !a; $('#rehacer3d').disabled = !b;
}

/* ---------- Controles ---------- */
function enlazar() {
  const c = ui.canvas;
  // PC: clic para capturar el ratón; con el ratón capturado, clic = elegir lo que miras
  c.addEventListener('click', () => {
    if (A.TACTIL) return;
    if (!document.pointerLockElement) { if (ui.panel.hidden) c.requestPointerLock?.()?.catch?.(() => {}); return; }
    if (llevando) return soltarLlevado();
    if (modo === 'juego') return usar();
    const s = apuntar();
    if (s) { ctx.punto = s.punto; elegir(s); }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!corriendo) return;
    ui.ayuda.hidden = A.TACTIL || !!document.pointerLockElement || !ui.panel.hidden || !!llevando;
  });
  document.addEventListener('mousemove', e => {
    if (!corriendo || document.pointerLockElement !== c) return;
    jug.yaw -= e.movementX * 0.0024; jug.pitch = Math.max(-1.45, Math.min(1.45, jug.pitch - e.movementY * 0.0024));
  });
  c.addEventListener('wheel', e => { if (llevando) { e.preventDefault(); girarLlevado(e.deltaY > 0 ? 15 : -15); } }, { passive: false });
  addEventListener('keydown', e => {
    if (!corriendo || e.target.matches?.('input')) return;
    const k = e.key.toLowerCase();
    teclas.add(k);
    if (llevando && (k === 'q' || k === 'e')) girarLlevado(k === 'q' ? -15 : 15);
    if (modo === 'juego' && k === ' ') { e.preventDefault(); saltar(); }
    if (modo === 'juego' && k === 'e' && !llevando) usar();
    if (k === 'f' && !llevando) editarApuntado();
    if (k === 'escape' && llevando) soltarLlevado();
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); historia(k === 'y' || e.shiftKey ? A.rehacer : A.deshacer); }
  });
  addEventListener('keyup', e => teclas.delete(e.key.toLowerCase()));
  addEventListener('blur', () => teclas.clear());

  // Móvil: joystick a la izquierda; arrastrar en el resto para mirar; tocar algo para elegirlo
  const jb = ui.joy, pomo = $('.joy-pomo', jb);
  jb.addEventListener('pointerdown', e => {
    e.preventDefault(); try { jb.setPointerCapture(e.pointerId); } catch { }
    const r = jb.getBoundingClientRect();
    Object.assign(joy, { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    moverJoy(e);
  });
  const moverJoy = e => {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy;
    const d = Math.hypot(dx, dy), max = 50;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    joy.x = dx / max; joy.y = dy / max;
    pomo.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  jb.addEventListener('pointermove', moverJoy);
  const finJoy = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; pomo.style.transform = ''; };
  jb.addEventListener('pointerup', finJoy); jb.addEventListener('pointercancel', finJoy);

  c.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || mirar.id != null) return;
    try { c.setPointerCapture(e.pointerId); } catch { }
    Object.assign(mirar, { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), mov: 0 });
  });
  c.addEventListener('pointermove', e => {
    if (e.pointerId !== mirar.id) return;
    const dx = e.clientX - mirar.x, dy = e.clientY - mirar.y;
    mirar.x = e.clientX; mirar.y = e.clientY; mirar.mov += Math.abs(dx) + Math.abs(dy);
    jug.yaw -= dx * 0.005; jug.pitch = Math.max(-1.45, Math.min(1.45, jug.pitch - dy * 0.005));
  });
  const finMirar = e => {
    if (e.pointerId !== mirar.id) return;
    mirar.id = null;
    if (mirar.mov < 10 && performance.now() - mirar.t < 350 && !llevando) {
      const r = c.getBoundingClientRect();
      if (modo === 'juego') return usar((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const s = apuntar((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      if (s) { ctx.punto = s.punto; elegir(s); } else if (!ui.panel.hidden) cerrarPanel();
    }
  };
  c.addEventListener('pointerup', finMirar); c.addEventListener('pointercancel', finMirar);

  $('#salir3d').onclick = salir;
  $('#editar3d').onclick = editarApuntado;
  const caja = $('#caja-ajustes'), fov = $('#fov'), alt = $('#altura');
  $('#ajustes3d').onclick = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    cerrarPanel(); fov.value = cam.fov; $('#fov-valor').textContent = `${cam.fov}°`;
    alt.value = Math.round(ALTURA * 100); $('#altura-valor').textContent = `${Math.round(ALTURA * 100)} cm`;
    caja.hidden = !caja.hidden; ui.ayuda.hidden = true;
  };
  $('#cerrar-ajustes').onclick = () => { caja.hidden = true; };
  fov.oninput = () => ponerFov(Number(fov.value));
  alt.oninput = () => ponerAltura(Number(alt.value) / 100);
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('mousedown', e => { if (e.button === 2 && document.pointerLockElement && !llevando) editarApuntado(); });
  $('#saltar3d').onpointerdown = ev => { ev.preventDefault(); saltar(); };
  $('#deshacer3d').onclick = () => historia(A.deshacer);
  $('#rehacer3d').onclick = () => historia(A.rehacer);
  $('#soltar').onclick = soltarLlevado;
  for (const b of ui.llevar.querySelectorAll('[data-giro]')) b.onclick = () => girarLlevado(Number(b.dataset.giro));
  $('#mas3d').onclick = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    A.abrirCatalogo(tipo => {
      const i = plantaEn(jug.y);
      A.antes();
      const m = A.crearMueble(tipo, jug.x - Math.sin(jug.yaw) * 1.8, jug.z - Math.cos(jug.yaw) * 1.8, plantas()[i].id, A.redondear(((-jug.yaw * 180 / Math.PI) % 360 + 540) % 360, 15) % 360);
      A.guardar(); construirTodo(); cerrarPanel();
      empezarLlevar({ k: 'mueble', id: m.id }, true);
    });
  };
  addEventListener('resize', ajustar);
}
/* Campo de visión (FOV), en grados: se guarda en este dispositivo */
function leerFov() { try { const v = Number(localStorage.getItem('arq.fov')); return v >= 50 && v <= 110 ? v : 72; } catch { return 72; } }
function ponerFov(v) {
  cam.fov = v; cam.updateProjectionMatrix();
  $('#fov-valor').textContent = `${v}°`;
  try { localStorage.setItem('arq.fov', String(v)); } catch { }
}
function ponerAltura(v) {
  ALTURA = v; OJOS = v - 0.12;
  $('#altura-valor').textContent = `${Math.round(v * 100)} cm`;
  try { localStorage.setItem('arq.altura', String(v)); } catch { }
}
function ajustar() {
  if (!ren) return;
  const w = innerWidth, h = innerHeight;
  ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
}

/* ---------- Entrar y salir ---------- */
function crearUI() {
  const d = document.createElement('div');
  d.id = 'juego'; d.hidden = true;
  d.innerHTML = `<canvas id="c3d"></canvas><div class="mira"></div>
    <div class="hud-arriba"><span class="hud-izq"><button type="button" class="btn" id="salir3d">✕ Plano</button></span><span id="info3d"></span><span class="hud-der"><button type="button" class="btn icono" id="ajustes3d" aria-label="Ajustes">⚙️</button><button type="button" class="btn icono" id="deshacer3d" aria-label="Deshacer">↶</button><button type="button" class="btn icono" id="rehacer3d" aria-label="Rehacer">↷</button><button type="button" class="btn" id="mas3d">+ Mueble</button></span></div>
    <div id="joy"><div class="joy-pomo"></div></div>
    <div id="pista3d" hidden></div>
    <div id="caja-ajustes" class="panel" hidden><div class="panel-cab"><b>⚙️ Ajustes</b><button type="button" class="btn icono" id="cerrar-ajustes" aria-label="Cerrar">✕</button></div>
      <label class="campo ancho"><span>Campo de visión: <b id="fov-valor"></b></span><input type="range" id="fov" min="50" max="110" step="1"></label>
      <label class="campo ancho"><span>Tu altura: <b id="altura-valor"></b></span><input type="range" id="altura" min="100" max="220" step="1"></label></div>
    <div id="acciones-juego"><button type="button" class="btn redondo" id="editar3d" aria-label="Editar lo que apuntas">✏️</button><button type="button" class="btn redondo" id="saltar3d" aria-label="Saltar">⤒</button></div>
    <div id="llevar" hidden><button type="button" class="btn" data-giro="-15">↺</button><button type="button" class="btn" id="soltar">✔ Soltar</button><button type="button" class="btn" data-giro="15">↻</button></div>
    <div id="ayuda3d"><b>Haz clic para jugar</b>WASD o flechas: andar · Mayús: correr · Ratón: mirar<br>Clic: elegir lo que miras · Esc: soltar el ratón</div>
    <div id="panel3d" class="panel" hidden></div>`;
  document.body.append(d);
  ui = { raiz: d, canvas: $('#c3d', d), panel: $('#panel3d', d), llevar: $('#llevar', d), ayuda: $('#ayuda3d', d), joy: $('#joy', d), info: $('#info3d', d), pista: $('#pista3d', d) };
  d.classList.toggle('tactil', A.TACTIL);
  ui.joy.hidden = !A.TACTIL;
  ren = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true });
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, A.TACTIL ? 1.5 : 2));
  ren.localClippingEnabled = true;
  ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05;
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  escena = new THREE.Scene();
  // Cielo: degradado de azul arriba a claro en el horizonte
  const cv = document.createElement('canvas'); cv.width = 2; cv.height = 256;
  const gc = cv.getContext('2d'), gr = gc.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#5f97d6'); gr.addColorStop(0.55, '#a9cdee'); gr.addColorStop(1, '#e8f1f7');
  gc.fillStyle = gr; gc.fillRect(0, 0, 2, 256);
  const cielo = new THREE.CanvasTexture(cv); cielo.colorSpace = THREE.SRGBColorSpace;
  escena.background = cielo;
  escena.fog = new THREE.Fog('#dbe9f4', 45, 170);
  cam = new THREE.PerspectiveCamera(leerFov(), 1, 0.05, 300);
  escena.add(new THREE.HemisphereLight('#eef4ff', '#9c8b74', 1.5));
  sol = new THREE.DirectionalLight('#fff1dc', 2.4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(A.TACTIL ? 1024 : 2048, A.TACTIL ? 1024 : 2048);
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
  escena.add(sol, sol.target);
  escena.add(new THREE.AmbientLight('#ffffff', 0.35));
  reloj = new THREE.Clock();
  enlazar();
}

export function iniciar({ x, y, planta }) {
  if (!ui) crearUI();
  const i = Math.max(0, A.plantaIdx(planta));
  Object.assign(jug, { x, z: y, yaw: 0, pitch: 0, vy: 0 });
  jug.y = A.base(i);
  jug.y = sueloEn(x, y, jug.y + 0.01);
  ui.raiz.hidden = false; ui.panel.hidden = true; ui.llevar.hidden = true; llevando = null;
  ui.ayuda.hidden = A.TACTIL;
  ponerModo();
  document.getElementById('editor').inert = true;
  ajustar();
  construirTodo();
  [jug.x, jug.z] = chocar(jug.x, jug.z, jug.y);
  corriendo = true; reloj.getDelta();
  requestAnimationFrame(paso);
}
function salir() {
  if (llevando) soltarLlevado();
  corriendo = false;
  if (document.pointerLockElement) document.exitPointerLock();
  cerrarPanel();
  ui.raiz.hidden = true;
  document.getElementById('editor').inert = false;
  teclas.clear();
  A.alSalir3D({ x: A.rr(jug.x), y: A.rr(jug.z), planta: plantas()[plantaEn(jug.y)].id });
}
window.Juego = { iniciar, salir, _paso: paso, _jug: jug };
