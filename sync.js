/* ---------- Sincronización con tu hoja de Google (la misma que Entreno y Supervivencia) ----------
 * Pestañas arq_casa (una fila por planta, pared, puerta, habitación, mueble o escalera), arq_guardados (tus configuraciones,
 * en trozos porque una celda no cabe más de 50 000 letras) y arq_ajustes (cuál está abierta y el candado).
 * Gana el cambio más reciente de cada fila. La primera vez que un móvil se conecta: si la hoja ya tiene una casa, manda la hoja;
 * si está vacía, este móvil lo sube todo.
 * base = cómo estaba cada fila la última vez que se habló con la hoja; pend = filas cambiadas aquí desde entonces. */
const ARQ_COLS = {
  arq_casa: ['id', 'lista', 'orden', 'datos'],
  arq_guardados: ['id', 'nombre', 'orden', 'datos'],
  arq_ajustes: ['id', 'valor'],
};
const ARQ_TABLAS = Object.keys(ARQ_COLS);
const LISTAS_CASA = ['plantas', ...Object.values(LISTA)];
const TROZO = 40000;
const ahoraISO = () => new Date().toISOString();
const leerS = (k, d) => { try { const v = localStorage.getItem('arq.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
function guardarS(k, v) { try { if (v == null) localStorage.removeItem('arq.' + k); else localStorage.setItem('arq.' + k, JSON.stringify(v)); } catch { } }
const conexion = () => leerS('conexion', null);
let syncLista = false, estadoSync = 'local', errorSync = '', sincronizandoYa = false, otraSync = false, timerSync, timerDetectar;

/** Las filas que salen de lo que hay en este móvil: { tabla: { id: [valores en el orden de las columnas] } } */
function filasLocales() {
  const f = Object.fromEntries(ARQ_TABLAS.map(t => [t, {}]));
  const fila = (t, o) => { f[t][o.id] = ARQ_COLS[t].map(c => o[c] == null ? '' : String(o[c])); };
  for (const l of LISTAS_CASA) (casa[l] || []).forEach((o, i) => fila('arq_casa', { id: l + ':' + o.id, lista: l, orden: i, datos: JSON.stringify(o) }));
  const meta = Object.fromEntries(Object.entries(casa).filter(([k]) => !LISTAS_CASA.includes(k)));
  fila('arq_casa', { id: '_meta', lista: '', orden: 0, datos: JSON.stringify(meta) });
  leerGuardados().forEach((g, i) => {
    const s = JSON.stringify(g);
    for (let n = 0; n * TROZO < s.length || n === 0; n++) fila('arq_guardados', { id: g.id + '~' + n, nombre: n ? '' : g.nombre, orden: i, datos: s.slice(n * TROZO, (n + 1) * TROZO) });
  });
  fila('arq_ajustes', { id: 'actual', valor: actualId || '' });
  fila('arq_ajustes', { id: 'bloqueo', valor: bloqueado ? '1' : '0' });
  fila('arq_ajustes', { id: 'paleta', valor: JSON.stringify(leerPaleta()) });
  return f;
}
const claveP = (t, id) => t + '|' + id;
const partir = k => { const i = k.indexOf('|'); return [k.slice(0, i), k.slice(i + 1)]; };
/** Apunta como pendiente cada fila que ya no es como la última vez que se sincronizó */
function detectarCambios() {
  const base = leerS('syncBase', {}), pend = leerS('syncPend', {}), loc = filasLocales();
  for (const t of ARQ_TABLAS) {
    const b = base[t] || {}, l = loc[t];
    for (const id of new Set([...Object.keys(b), ...Object.keys(l)])) {
      const cur = l[id] ? JSON.stringify(l[id]) : null, k = claveP(t, id);
      if (cur === (b[id] ?? null)) delete pend[k];
      else if (!pend[k] || pend[k].h !== cur) pend[k] = { m: ahoraISO(), h: cur };
    }
  }
  guardarS('syncPend', pend);
  return pend;
}
/** Lo llaman guardar() y lo demás que se sincroniza: algo ha cambiado */
function cambioLocal() {
  if (!syncLista) return;
  clearTimeout(timerDetectar);
  timerDetectar = setTimeout(() => { if (Object.keys(detectarCambios()).length && conexion() && !sincronizandoYa) { estadoSync = 'pendiente'; pintarSync(); programarSync(1500); } }, 400);
}
function programarSync(ms = 0) { clearTimeout(timerSync); timerSync = setTimeout(sincronizar, ms); }

async function apiHoja(cuerpo) {
  const c = conexion();
  const r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ ...cuerpo, clave: c.clave }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  let j;
  try { j = await r.json(); } catch { throw new Error('La URL no devuelve datos válidos'); }
  if (!j.ok) throw new Error(j.error || 'Error desconocido');
  return j;
}

/** Convierte las filas de la hoja en la casa, las configuraciones y los ajustes, y lo guarda en el móvil */
function aplicarFilas(filas) {
  const vals = (t, id) => { const a = JSON.parse(filas[t][id]); return Object.fromEntries(ARQ_COLS[t].map((c, i) => [c, a[i]])); };
  const json = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
  // La casa (solo si la hoja tiene una)
  const filasCasa = Object.keys(filas.arq_casa).map(id => vals('arq_casa', id));
  const meta = filasCasa.find(x => x.id === '_meta');
  if (meta) {
    const c = { ...json(meta.datos, {}) };
    for (const l of LISTAS_CASA) c[l] = filasCasa.filter(x => x.lista === l).sort((a, b) => Number(a.orden) - Number(b.orden)).map(x => json(x.datos, null)).filter(Boolean);
    if (c.plantas.length && JSON.stringify(c) !== JSON.stringify(casa)) {
      casa = c;
      if (plantaIdx(plantaId) < 0) plantaId = casa.plantas[0].id;
      if (sel && !obj(sel.k, sel.id)) sel = null;
      try { localStorage.setItem('arq.casa', JSON.stringify(casa)); } catch { }
    }
  }
  // Las configuraciones: se juntan sus trozos
  const grupos = {};
  for (const id of Object.keys(filas.arq_guardados)) {
    const x = vals('arq_guardados', id), j = id.lastIndexOf('~');
    (grupos[id.slice(0, j)] ||= []).push({ n: Number(id.slice(j + 1)), orden: Number(x.orden), datos: x.datos });
  }
  const lista = Object.values(grupos).map(tr => { tr.sort((a, b) => a.n - b.n); return { orden: tr[0].orden, g: json(tr.map(t => t.datos).join(''), null) }; })
    .filter(x => x.g?.casa).sort((a, b) => a.orden - b.orden).map(x => x.g);
  try { if (lista.length) localStorage.setItem('arq.guardados', JSON.stringify(lista)); else localStorage.removeItem('arq.guardados'); } catch { }
  if (filas.arq_ajustes.actual) ponerActual(vals('arq_ajustes', 'actual').valor || null);
  if (filas.arq_ajustes.paleta) {
    const p = json(vals('arq_ajustes', 'paleta').valor, null);
    if (Array.isArray(p)) try { localStorage.setItem('arq.paleta', JSON.stringify(p)); } catch { }
  }
  if (filas.arq_ajustes.bloqueo) {
    const b = vals('arq_ajustes', 'bloqueo').valor === '1';
    if (b !== bloqueado) { bloqueado = b; try { localStorage.setItem('arq.bloqueo', b ? '1' : '0'); } catch { } if (b && sel && esEstructura(sel.k)) sel = null; pintarBloqueo(); }
  }
}

const en3D = () => { const j = $('#juego'); return !!j && !j.hidden; };
async function sincronizar() {
  if (!conexion()) { estadoSync = 'local'; return pintarSync(); }
  if (sincronizandoYa) { otraSync = true; return; }
  if (!navigator.onLine) { estadoSync = 'offline'; return pintarSync(); }
  // Mientras paseas en 3D o arrastras algo, se espera: así no cambia nada bajo tus pies
  if (en3D() || gesto) return programarSync(4000);
  sincronizandoYa = true; estadoSync = 'sync'; pintarSync();
  const antesS = JSON.stringify(casa);
  const primera = !leerS('syncHecha', false);
  try {
    const pend = detectarCambios(), enviados = primera ? {} : { ...pend };
    // La primera vez solo se lee
    const cambios = Object.entries(enviados).map(([k, p]) => {
      const [t, id] = partir(k);
      const datos = p.h ? Object.fromEntries(ARQ_COLS[t].map((c, j) => [c, JSON.parse(p.h)[j]])) : { id };
      return { tabla: t, datos: { ...datos, modificado: p.m, borrado: p.h ? '' : '1' } };
    });
    const res = await apiHoja({ accion: 'sync', tablas: ARQ_TABLAS, cambios });
    if (ARQ_TABLAS.some(t => !Array.isArray(res[t]))) throw new Error('Falta actualizar el script de la hoja');
    const base = {};
    for (const t of ARQ_TABLAS) {
      base[t] = {};
      for (const r of res[t]) if (r.id && r.borrado !== '1') base[t][r.id] = JSON.stringify(ARQ_COLS[t].map(c => r[c] ?? ''));
    }
    // Lo enviado ya está en la hoja; lo que cambió mientras tanto sigue pendiente
    const ahoraPend = leerS('syncPend', {});
    for (const k of Object.keys(enviados)) if (ahoraPend[k]?.m === enviados[k].m && ahoraPend[k]?.h === enviados[k].h) delete ahoraPend[k];
    // Primera vez: si la hoja ya tiene una casa, manda la hoja entera; si no, se sube todo lo de este móvil
    if (primera && Object.keys(base.arq_casa).length) for (const k of Object.keys(ahoraPend)) delete ahoraPend[k];
    // Lo que verás: la hoja + lo pendiente de este móvil
    const filas = JSON.parse(JSON.stringify(base));
    for (const [k, p] of Object.entries(ahoraPend)) {
      const [t, id] = partir(k);
      if (p.h) filas[t][id] = p.h; else delete filas[t][id];
    }
    aplicarFilas(filas);
    guardarS('syncBase', base);
    guardarS('syncPend', ahoraPend);
    guardarS('syncHecha', true);
    errorSync = '';
    estadoSync = Object.keys(detectarCambios()).length ? 'pendiente' : 'ok';
    if (primera || estadoSync === 'pendiente') otraSync = true;
  } catch (e) {
    estadoSync = !navigator.onLine || e instanceof TypeError ? 'offline' : 'error';
    errorSync = e.message;
    console.warn('Sync:', e);
  } finally {
    sincronizandoYa = false;
    if (JSON.stringify(casa) !== antesS) { pintarTodo(); if (!$('.fondo')) toast('☁️ Actualizado desde la hoja'); }
    pintarSync();
    if (otraSync && estadoSync !== 'error') { otraSync = false; programarSync(500); }
  }
}

function textoSync() {
  const n = Object.keys(leerS('syncPend', {})).length, pl = n > 1 ? 's' : '';
  switch (estadoSync) {
    case 'local': return 'Solo en este móvil';
    case 'sync': return 'Sincronizando…';
    case 'offline': return n ? `Sin conexión · ${n} cambio${pl} pendiente${pl}` : 'Sin conexión';
    case 'error': return `Error al sincronizar${errorSync ? `: ${errorSync}` : ''}`;
    case 'pendiente': return `${n} cambio${pl} pendiente${pl}`;
    default: return 'Sincronizado';
  }
}
function pintarSync() { const el = $('#estado-sync'); if (el) { el.className = 'estado-sync e-' + estadoSync; el.textContent = textoSync(); } }

/** La conexión de Entreno (está en este mismo móvil y en la misma web, así que se puede leer) */
function conexionEntreno() {
  return new Promise(res => {
    let r;
    try { r = indexedDB.open('entreno', 1); } catch { return res(null); }
    r.onupgradeneeded = () => r.result.createObjectStore('kv');   // igual que Entreno, por si aún no existe
    r.onerror = () => res(null);
    r.onsuccess = () => {
      try {
        const db = r.result, q = db.transaction('kv', 'readonly').objectStore('kv').get('config');
        q.onsuccess = () => { db.close(); const c = q.result; res(c?.url && c?.clave ? { url: c.url, clave: c.clave } : null); };
        q.onerror = () => { db.close(); res(null); };
      } catch { res(null); }
    };
  });
}
async function conectar(c) {
  const previa = conexion();
  guardarS('conexion', c);
  try { await apiHoja({ accion: 'ping' }); }
  catch (e) { guardarS('conexion', previa); throw e; }
  guardarS('sinConexion', null);
  guardarS('syncHecha', null); guardarS('syncBase', null);
  detectarCambios();
  await sincronizar();
}
/** Al abrir: si aún no está conectada y Entreno sí, usa la misma conexión */
async function iniciarSync() {
  syncLista = true;
  if (!conexion() && !leerS('sinConexion', false)) {
    const c = await conexionEntreno();
    if (c) { guardarS('conexion', c); guardarS('syncHecha', null); guardarS('syncBase', null); }
  }
  if (conexion()) sincronizar(); else { estadoSync = 'local'; pintarSync(); }
}
addEventListener('online', () => programarSync());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && conexion()) programarSync(); });

/** El apartado del menú */
function bloqueSync() {
  return conexion() ? `<h3 class="sec">☁️ Tu hoja de Google</h3>
      <p id="estado-sync" class="estado-sync e-${estadoSync}">${esc(textoSync())}</p>
      <div class="menu-btns"><button type="button" class="btn" id="sync-ya">Sincronizar ahora</button>
        <button type="button" class="btn" id="desconectar">Desconectar</button></div>`
    : `<h3 class="sec">☁️ Tu hoja de Google</h3>
      <p class="estado-sync e-local">Solo en este móvil</p>
      <button type="button" class="btn primario ancho" id="conectar-entreno">Usar la conexión de Entreno</button>
      <details class="mano"><summary>Poner la URL y la clave a mano</summary>
        <form id="f-conexion" class="f-conexion" autocomplete="off">
          <label class="campo ancho"><span>URL del script</span><input type="url" name="url" required placeholder="https://script.google.com/macros/s/…/exec"></label>
          <label class="campo ancho"><span>Clave</span><input type="password" name="clave" required autocomplete="off"></label>
          <button class="btn primario ancho" type="submit">Conectar</button></form></details>`;
}
function enlazarSync() {
  const repintar = () => { cerrarHoja(); $('#menu').click(); };
  const ya = $('#sync-ya');
  if (ya) ya.onclick = () => sincronizar();
  const des = $('#desconectar');
  if (des) des.onclick = () => {
    if (!confirm('¿Desconectar de la hoja? Lo que ya está en la hoja se queda allí; este móvil dejará de sincronizar.')) return;
    guardarS('conexion', null); guardarS('sinConexion', true); estadoSync = 'local'; repintar(); toast('Desconectada: solo en este móvil');
  };
  const ce = $('#conectar-entreno');
  if (ce) ce.onclick = async () => {
    const c = await conexionEntreno();
    if (!c) return toast('Entreno no está conectada en este móvil: pon la URL y la clave a mano');
    ce.disabled = true; ce.textContent = 'Conectando…';
    try { await conectar(c); toast('Conectada a tu hoja'); } catch (e) { toast('No se pudo conectar: ' + e.message); }
    repintar();
  };
  const f = $('#f-conexion');
  if (f) f.onsubmit = async ev => {
    ev.preventDefault();
    const b = $('button[type=submit]', f); b.disabled = true; b.textContent = 'Conectando…';
    try { await conectar({ url: f.url.value.trim(), clave: f.clave.value }); toast('Conectada a tu hoja'); repintar(); }
    catch (e) { toast('No se pudo conectar: ' + e.message); b.disabled = false; b.textContent = 'Conectar'; }
  };
}
iniciarSync();
