'use strict';
/* Arquitecto: dibuja el plano de tu casa (paredes, puertas, ventanas, habitaciones, muebles, escaleras)
 * y paséate por ella en 3D (tres.js). Todo se mide en metros; en el plano x va a la derecha e y hacia abajo. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const rr = v => Math.round(v * 1000) / 1000;
const redondear = (v, p) => rr(Math.round(v / p) * p);
const num = v => (Math.round(v * 100) / 100).toLocaleString('es-ES', { maximumFractionDigits: 2 });
const metros = v => num(v) + ' m';
const TACTIL = matchMedia('(pointer: coarse)').matches;

/* ---------- Catálogo de muebles ----------
 * Cada pieza: forma (b caja, c cilindro vertical, cz cilindro tumbado hacia delante, s esfera),
 * de [x, y, z] a [x, y, z] en proporción al mueble (x = ancho, y = alto, z = fondo; z = 1 es el frente), y color
 * ('m' = el color del mueble). */
const P = (f, x0, y0, z0, x1, y1, z1, c = 'm') => [f, x0, y0, z0, x1, y1, z1, c];
const patas = (h, g = 0.06, c = 'm') => [[0, 0], [1 - g, 0], [0, 1 - g], [1 - g, 1 - g]].map(([x, z]) => P('b', x, 0, z, x + g, h, z + g, c));
/** Las camas: base, colchón, cabecero, almohadas y edredón ('t' = color de la ropa de cama) */
function modelosCama(doble) {
  const g = doble ? 0.04 : 0.06;
  const hacer = estilo => {
    const base = estilo === 'canape' ? [P('b', 0, 0, 0, 1, 0.6, 1)] : estilo === 'baja' ? [P('b', -0.02, 0, -0.02, 1.02, 0.25, 1.02)] : [P('b', 0, 0.15, 0, 1, 0.6, 1), ...patas(0.15, g)];
    const y = estilo === 'baja' ? 0.25 : 0.6, top = y + 0.4;
    const cab = { clasica: [P('b', 0, 0, 0, 1, 2, 0.04)], acolchado: [P('b', -0.02, 0.3, 0, 1.02, 2.4, 0.1)], canape: [P('b', 0, 0, 0, 1, 2, 0.04)], sin: [], baja: [P('b', -0.02, 0, 0, 1.02, 1.5, 0.03)] }[estilo];
    const alm = doble ? [P('b', 0.08, top, 0.06, 0.46, top + 0.2, 0.22, '#ffffff'), P('b', 0.54, top, 0.06, 0.92, top + 0.2, 0.22, '#ffffff')] : [P('b', 0.15, top, 0.06, 0.85, top + 0.2, 0.22, '#ffffff')];
    return [...base, P('b', 0.02, y, 0.03, 0.98, top, 0.99, '#f3f1ea'), ...cab, ...alm, P('b', 0.02, top, 0.4, 0.98, top + 0.06, 1, 't')];
  };
  return { clasica: { n: 'Con cabecero', piezas: hacer('clasica') }, acolchado: { n: 'Cabecero acolchado', piezas: hacer('acolchado') }, sin: { n: 'Sin cabecero', piezas: hacer('sin') },
    canape: { n: 'Canapé', piezas: hacer('canape') }, baja: { n: 'Baja', piezas: hacer('baja') } };
}
const CATALOGO = {
  mesa: { n: 'Mesa', e: '🍽️', an: 1.4, fo: 0.8, al: 0.75, c: '#a0703c', modelos: {
    patas: { n: 'Cuatro patas', piezas: [...patas(0.95), P('b', 0, 0.95, 0, 1, 1, 1)] },
    laterales: { n: 'Laterales', piezas: [P('b', 0.04, 0, 0.08, 0.08, 0.95, 0.92), P('b', 0.92, 0, 0.08, 0.96, 0.95, 0.92), P('b', 0.08, 0.5, 0.47, 0.92, 0.56, 0.53), P('b', 0, 0.95, 0, 1, 1, 1)] },
    central: { n: 'Pie central', piezas: [P('b', 0.3, 0, 0.25, 0.7, 0.04, 0.75), P('b', 0.45, 0.04, 0.42, 0.55, 0.95, 0.58), P('b', 0, 0.95, 0, 1, 1, 1)] },
    cristal: { n: 'Cristal', piezas: [...patas(0.96, 0.025, '#555'), P('b', 0, 0.96, 0, 1, 1, 1, 'vidrio')] } } },
  'mesa-redonda': { n: 'Mesa redonda', e: '⚪', an: 1, fo: 1, al: 0.75, c: '#a0703c', modelos: {
    central: { n: 'Pie central', piezas: [P('c', 0, 0.95, 0, 1, 1, 1), P('c', 0.44, 0.04, 0.44, 0.56, 0.95, 0.56), P('c', 0.25, 0, 0.25, 0.75, 0.04, 0.75)] },
    patas: { n: 'Cuatro patas', piezas: [...[[0.2, 0.2], [0.74, 0.2], [0.2, 0.74], [0.74, 0.74]].map(([x, z]) => P('b', x, 0, z, x + 0.06, 0.95, z + 0.06)), P('c', 0, 0.95, 0, 1, 1, 1)] },
    cristal: { n: 'Cristal', piezas: [P('c', 0, 0.96, 0, 1, 1, 1, 'vidrio'), P('c', 0.46, 0.04, 0.46, 0.54, 0.96, 0.54, '#555'), P('c', 0.3, 0, 0.3, 0.7, 0.04, 0.7, '#555')] } } },
  'mesa-centro': { n: 'Mesa de centro', e: '☕', an: 1.1, fo: 0.6, al: 0.45, c: '#a0703c', modelos: {
    patas: { n: 'Cuatro patas', piezas: [...patas(0.9, 0.06), P('b', 0, 0.9, 0, 1, 1, 1)] },
    balda: { n: 'Con balda', piezas: [...patas(0.9, 0.06), P('b', 0, 0.9, 0, 1, 1, 1), P('b', 0.03, 0.22, 0.03, 0.97, 0.3, 0.97)] },
    redonda: { n: 'Redonda', piezas: [P('c', 0.35, 0, 0.3, 0.65, 0.9, 0.7), P('c', 0, 0.9, 0, 1, 1, 1)] },
    cristal: { n: 'Cristal', piezas: [...patas(0.92, 0.03, '#555'), P('b', 0, 0.92, 0, 1, 1, 1, 'vidrio')] } } },
  silla: { n: 'Silla', e: '🪑', an: 0.45, fo: 0.45, al: 0.9, c: '#8a5a2b', c2: '#c9b79c', n2: 'Tapizado', modelos: {
    clasica: { n: 'Clásica', piezas: [...patas(0.5, 0.1), P('b', 0, 0.5, 0, 1, 0.56, 1), P('b', 0, 0.56, 0, 1, 1, 0.1)] },
    tapizada: { n: 'Tapizada', piezas: [...patas(0.45, 0.08), P('b', 0, 0.45, 0, 1, 0.56, 1, 't'), P('b', 0, 0.56, 0, 1, 1, 0.14, 't')] },
    taburete: { n: 'Taburete', piezas: [...patas(0.9, 0.08), P('c', 0, 0.9, 0, 1, 1, 1, 't')] } } },
  sofa: { n: 'Sofá', e: '🛋️', an: 2, fo: 0.9, al: 0.85, c: '#5b7c99', c2: '#e9dfcf', n2: 'Cojines', modelos: {
    clasico: { n: 'Con brazos', piezas: [P('b', 0, 0.12, 0, 1, 0.5, 1), P('b', 0, 0.5, 0, 1, 1, 0.25), P('b', 0, 0.5, 0.25, 0.08, 0.72, 1), P('b', 0.92, 0.5, 0.25, 1, 0.72, 1), ...patas(0.12, 0.04, '#333')] },
    sinbrazos: { n: 'Sin brazos', piezas: [P('b', 0, 0.12, 0, 1, 0.5, 1), P('b', 0, 0.5, 0, 1, 1, 0.25), ...patas(0.12, 0.04, '#333')] },
    cojines: { n: 'Con cojines', piezas: [P('b', 0, 0.12, 0, 1, 0.5, 1), P('b', 0, 0.5, 0, 1, 1, 0.25), P('b', 0, 0.5, 0.25, 0.08, 0.72, 1), P('b', 0.92, 0.5, 0.25, 1, 0.72, 1), ...patas(0.12, 0.04, '#333'),
      P('b', 0.1, 0.5, 0.25, 0.49, 0.95, 0.42, 't'), P('b', 0.51, 0.5, 0.25, 0.9, 0.95, 0.42, 't')] },
    bajo: { n: 'Bajo', piezas: [P('b', -0.01, 0, -0.01, 1.01, 0.35, 1.01), P('b', 0, 0.35, 0, 1, 0.8, 0.22), P('b', 0, 0.35, 0.22, 1, 0.5, 1, 't')] } } },
  sillon: { n: 'Sillón', e: '💺', an: 0.85, fo: 0.85, al: 0.9, c: '#9b5d4a', piezas: [P('b', 0, 0.12, 0, 1, 0.5, 1), P('b', 0, 0.5, 0, 1, 1, 0.25), P('b', 0, 0.5, 0.25, 0.15, 0.72, 1), P('b', 0.85, 0.5, 0.25, 1, 0.72, 1), ...patas(0.12, 0.08, '#333')] },
  cama: { n: 'Cama doble', e: '🛏️', an: 1.5, fo: 2, al: 0.5, c: '#7a5c42', c2: '#8fb3d9', n2: 'Ropa de cama', modelos: modelosCama(true) },
  'cama-individual': { n: 'Cama individual', e: '🛌', an: 0.9, fo: 1.9, al: 0.5, c: '#7a5c42', c2: '#d98f6b', n2: 'Ropa de cama', modelos: modelosCama(false) },
  'cama-canguro': { n: 'Cama canguro', e: '🛏️', an: 0.9, fo: 1.9, al: 0.62, c: '#ece6dc',
    piezas: [...patas(0.68, 0.05), P('b', 0, 0.6, 0, 1, 0.72, 1), P('b', 0.02, 0.72, 0.01, 0.98, 1, 0.99, '#f3f1ea'),
      P('b', 0.15, 1, 0.04, 0.85, 1.14, 0.2, '#ffffff')],
    // la de abajo: igual de grande que la de arriba (cerrada queda justo debajo)
    abajo: [P('b', 0, 0.07, 0, 1, 0.3, 1), P('b', 0.02, 0.3, 0.01, 0.98, 0.55, 0.99, '#f3f1ea'), P('b', 0.15, 0.55, 0.04, 0.85, 0.68, 0.2, '#ffffff')] },
  armario: { n: 'Armario', e: '🚪', an: 1.2, fo: 0.6, al: 2.1, c: '#d8c3a5', modelos: {
    dos: { n: 'Dos puertas', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0.497, 0.03, 0.99, 0.503, 0.97, 1.01, '#5c4a36'), P('b', 0.45, 0.45, 1, 0.47, 0.6, 1.03, '#555'), P('b', 0.53, 0.45, 1, 0.55, 0.6, 1.03, '#555')] },
    tres: { n: 'Tres puertas', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0.33, 0.03, 0.99, 0.336, 0.97, 1.01, '#5c4a36'), P('b', 0.664, 0.03, 0.99, 0.67, 0.97, 1.01, '#5c4a36'),
      P('b', 0.29, 0.45, 1, 0.31, 0.6, 1.03, '#555'), P('b', 0.36, 0.45, 1, 0.38, 0.6, 1.03, '#555'), P('b', 0.93, 0.45, 1, 0.95, 0.6, 1.03, '#555')] },
    corredero: { n: 'Corredero', piezas: [P('b', 0, 0, 0, 1, 1, 0.94), P('b', 0, 0.01, 0.94, 0.52, 0.99, 0.97), P('b', 0.48, 0.01, 0.97, 1, 0.99, 1),
      P('b', 0.46, 0.35, 0.97, 0.475, 0.65, 0.99, '#555'), P('b', 0.505, 0.35, 1, 0.52, 0.65, 1.02, '#555')] },
    espejo: { n: 'Con espejo', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0.497, 0.03, 0.99, 0.503, 0.97, 1.01, '#5c4a36'), P('b', 0.06, 0.08, 1, 0.42, 0.92, 1.012, '#d7e8f0'),
      P('b', 0.45, 0.45, 1, 0.47, 0.6, 1.03, '#555'), P('b', 0.53, 0.45, 1, 0.55, 0.6, 1.03, '#555')] } } },
  estanteria: { n: 'Estantería', e: '📚', an: 0.9, fo: 0.35, al: 1.9, c: '#c9a77c', piezas: [P('b', 0, 0, 0, 0.04, 1, 1), P('b', 0.96, 0, 0, 1, 1, 1), P('b', 0, 0, 0, 1, 1, 0.06), ...[0, 0.25, 0.5, 0.75, 0.98].map(y => P('b', 0, y, 0, 1, y + 0.02, 1)), P('b', 0.08, 0.27, 0.1, 0.4, 0.4, 0.9, '#b23b3b'), P('b', 0.5, 0.52, 0.1, 0.9, 0.63, 0.9, '#2f6db5'), P('b', 0.1, 0.77, 0.1, 0.55, 0.88, 0.9, '#3d8b4f')] },
  mesilla: { n: 'Mesilla', e: '🗄️', an: 0.45, fo: 0.4, al: 0.5, c: '#a0703c', modelos: {
    cajon: { n: 'Un cajón', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0.05, 0.55, 1, 0.95, 0.57, 1.02, '#3d2b1a'), P('b', 0.4, 0.72, 1, 0.6, 0.78, 1.04, '#555')] },
    dos: { n: 'Dos cajones', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0.05, 0.49, 1, 0.95, 0.51, 1.02, '#3d2b1a'), P('b', 0.4, 0.72, 1, 0.6, 0.78, 1.04, '#555'), P('b', 0.4, 0.22, 1, 0.6, 0.28, 1.04, '#555')] },
    abierta: { n: 'Abierta', piezas: [P('b', 0, 0, 0, 1, 0.06, 1), P('b', 0, 0.94, 0, 1, 1, 1), P('b', 0, 0, 0, 0.06, 1, 1), P('b', 0.94, 0, 0, 1, 1, 1), P('b', 0, 0, 0, 1, 1, 0.06), P('b', 0, 0.47, 0, 1, 0.53, 1)] },
    patas: { n: 'Con patas', piezas: [...patas(0.35, 0.08), P('b', 0, 0.35, 0, 1, 1, 1), P('b', 0.05, 0.66, 1, 0.95, 0.68, 1.02, '#3d2b1a'), P('b', 0.4, 0.8, 1, 0.6, 0.86, 1.04, '#555')] } } },
  escritorio: { n: 'Escritorio', e: '🖥️', an: 1.2, fo: 0.6, al: 0.75, c: '#e3dccf', modelos: {
    laterales: { n: 'Laterales', piezas: [P('b', 0, 0.96, 0, 1, 1, 1), P('b', 0, 0, 0, 0.04, 0.96, 1), P('b', 0.96, 0, 0, 1, 0.96, 1)] },
    patas: { n: 'Patas de metal', piezas: [...patas(0.96, 0.03, '#444'), P('b', 0, 0.96, 0, 1, 1, 1)] },
    cajonera: { n: 'Con cajonera', piezas: [P('b', 0, 0.96, 0, 1, 1, 1), P('b', 0.96, 0, 0, 1, 0.96, 1), P('b', 0, 0, 0, 0.32, 0.96, 1),
      P('b', 0.02, 0.32, 1, 0.3, 0.335, 1.01, '#555'), P('b', 0.02, 0.64, 1, 0.3, 0.655, 1.01, '#555')] } } },
  tele: { n: 'Mueble con tele', e: '📺', an: 1.6, fo: 0.45, al: 1.25, c: '#4a3b30', piezas: [P('b', 0, 0, 0, 1, 0.38, 1), P('b', 0.12, 0.45, 0.35, 0.88, 1, 0.42, '#111'), P('b', 0.45, 0.38, 0.3, 0.55, 0.45, 0.6, '#222')] },
  nevera: { n: 'Nevera', e: '🧊', an: 0.6, fo: 0.65, al: 1.85, c: '#e8e8e8', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0, 0.64, 0.99, 1, 0.65, 1.01, '#999'), P('b', 0.85, 0.7, 1, 0.9, 0.85, 1.05, '#888'), P('b', 0.85, 0.45, 1, 0.9, 0.6, 1.05, '#888')] },
  encimera: { n: 'Encimera', e: '🧱', an: 1.2, fo: 0.6, al: 0.9, c: '#f1eee8', piezas: [P('b', 0, 0, 0, 1, 0.95, 1), P('b', 0, 0.95, 0, 1, 1, 1.03, '#555'), P('b', 0.497, 0.05, 1, 0.503, 0.9, 1.01, '#999')] },
  cocina: { n: 'Placa de cocina', e: '🍳', an: 0.6, fo: 0.6, al: 0.9, c: '#f1eee8', piezas: [P('b', 0, 0, 0, 1, 0.95, 1), P('b', 0, 0.95, 0, 1, 1, 1.03, '#222'), ...[[0.15, 0.15], [0.55, 0.15], [0.15, 0.55], [0.55, 0.55]].map(([x, z]) => P('c', x, 1, z, x + 0.3, 1.01, z + 0.3, '#444')), P('b', 0.1, 0.1, 1, 0.9, 0.7, 1.01, '#333')] },
  fregadero: { n: 'Fregadero', e: '🚰', an: 0.8, fo: 0.6, al: 0.9, c: '#f1eee8', piezas: [P('b', 0, 0, 0, 1, 0.95, 1), P('b', 0, 0.95, 0, 1, 1, 1.03, '#555'), P('b', 0.15, 0.96, 0.25, 0.85, 1.005, 0.85, '#b8bcc2'), P('c', 0.46, 1, 0.08, 0.54, 1.3, 0.16, '#c0c4ca'), P('b', 0.48, 1.25, 0.12, 0.52, 1.28, 0.4, '#c0c4ca')] },
  lavadora: { n: 'Lavadora', e: '🫧', an: 0.6, fo: 0.6, al: 0.85, c: '#f4f4f4', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('cz', 0.2, 0.25, 1, 0.8, 0.75, 1.03, '#9aa7b3'), P('b', 0.05, 0.85, 1, 0.5, 0.95, 1.01, '#ccc')] },
  inodoro: { n: 'Inodoro', e: '🚽', an: 0.4, fo: 0.65, al: 0.8, c: '#ffffff', piezas: [P('b', 0.05, 0.5, 0, 0.95, 1, 0.3), P('c', 0.1, 0, 0.25, 0.9, 0.5, 1), P('c', 0.08, 0.5, 0.25, 0.92, 0.53, 1)] },
  lavabo: { n: 'Lavabo', e: '🪥', an: 0.6, fo: 0.45, al: 0.85, c: '#ffffff', piezas: [P('c', 0.38, 0, 0.2, 0.62, 0.85, 0.45), P('b', 0, 0.85, 0, 1, 1, 1), P('b', 0.12, 0.9, 0.25, 0.88, 1.005, 0.85, '#d7e7ef'), P('c', 0.47, 1, 0.08, 0.53, 1.2, 0.18, '#c0c4ca'), P('b', 0.1, 1.4, 0, 0.9, 2, 0.03, '#cfe3ef')] },
  ducha: { n: 'Ducha', e: '🚿', an: 0.9, fo: 0.9, al: 2, c: '#f4f4f4', piezas: [P('b', 0, 0, 0, 1, 0.03, 1), P('b', 0, 0.03, 0.98, 1, 1, 1, 'cristal'), P('b', 0.98, 0.03, 0, 1, 1, 1, 'cristal'), P('c', 0.45, 0.9, 0, 0.55, 0.95, 0.2, '#c0c4ca'), P('b', 0.48, 0.5, 0, 0.52, 0.95, 0.02, '#c0c4ca')] },
  banera: { n: 'Bañera', e: '🛁', an: 1.7, fo: 0.75, al: 0.55, c: '#ffffff', piezas: [P('b', 0, 0, 0, 1, 1, 1), P('b', 0.04, 0.5, 0.08, 0.96, 1.005, 0.92, '#bfe0ee'), P('c', 0.03, 1, 0.45, 0.06, 1.35, 0.55, '#c0c4ca')] },
  planta: { n: 'Planta', e: '🪴', an: 0.45, fo: 0.45, al: 1.2, c: '#3c8d2f', piezas: [P('c', 0.2, 0, 0.2, 0.8, 0.3, 0.8, '#a0522d'), P('s', 0, 0.3, 0, 1, 0.8, 1), P('s', 0.15, 0.6, 0.15, 0.85, 1, 0.85)] },
  alfombra: { n: 'Alfombra', e: '🟫', an: 2, fo: 1.4, al: 0.01, c: '#b8574a', piezas: [P('b', 0, 0, 0, 1, 1, 1)] },
  lampara: { n: 'Lámpara de pie', e: '💡', an: 0.4, fo: 0.4, al: 1.6, c: '#f5e6b8', piezas: [P('c', 0.2, 0, 0.2, 0.8, 0.03, 0.8, '#333'), P('c', 0.47, 0.03, 0.47, 0.53, 0.8, 0.53, '#333'), P('c', 0, 0.8, 0, 1, 1, 1)] },
  bloque: { n: 'Bloque', e: '📦', an: 1, fo: 1, al: 1, c: '#b9a98f', piezas: [P('b', 0, 0, 0, 1, 1, 1)] },
};
// Los que tienen varios modelos: sin elegir, el primero
for (const C of Object.values(CATALOGO)) if (C.modelos && !C.piezas) C.piezas = Object.values(C.modelos)[0].piezas;
const modeloDe = m => { const C = CATALOGO[m.tipo]; return C?.modelos?.[m.modelo] ? m.modelo : C?.modelos ? Object.keys(C.modelos)[0] : null; };
const piezasDe = m => { const C = CATALOGO[m.tipo] || CATALOGO.bloque; return C.modelos?.[modeloDe(m)]?.piezas || C.piezas; };
/* Suelos (la textura; el color de la habitación la tiñe) */
const SUELOS = { parquet: 'Parquet', espiga: 'Espiga', baldosa: 'Baldosa', marmol: 'Mármol', terrazo: 'Terrazo', hidraulico: 'Hidráulico',
  ajedrez: 'Ajedrez', moqueta: 'Moqueta', cemento: 'Cemento', losa: 'Losa', cesped: 'Césped' };
const sueloDe = s => SUELOS[s.suelo] ? s.suelo : (/garaje/i.test(s.nombre) ? 'cemento' : /ba[ñn]o|aseo|cocina(?! y sal)|terraza|lavader/i.test(s.nombre) ? 'baldosa' : 'parquet');
const PARED_POR_DEFECTO = '#f3f0ea';
const HUECOS = {
  puerta: { n: 'Puerta', e: '🚪', an: 0.78, al: 2.05, base: 0, marco: 0.08 },
  ventana: { n: 'Ventana', e: '🪟', an: 1.2, al: 1.2, base: 0.9 },
  paso: { n: 'Paso abierto', e: '⬜', an: 0.9, al: 2.1, base: 0 },
  corredera: { n: 'Puerta corredera', c: 'Corredera', e: '🪟', an: 1.8, al: 2.1, base: 0 },
};

/* ---------- La casa ----------
 * casa = { plantas: [{ id, nombre, alto }] (de abajo arriba),
 *   paredes: [{ id, p (planta), x1, y1, x2, y2, g (grosor) }],
 *   huecos: [{ id, pared, tipo, t (metros desde el inicio de la pared hasta el centro), an, al, base, lado, inv }],
 *   salas: [{ id, p, nombre, pts: [[x, y]…], color }],
 *   muebles: [{ id, p, tipo, x, y, rot (grados), an, fo, al, color }],
 *   escaleras: [{ id, p, x, y, rot, an, fo, forma ('recta' | 'u'), giro (-1 | 1) }] (suben hacia su frente, hasta la planta de encima;
 *     en U: un tramo sube por un lado, gira en un rellano al fondo y el otro tramo vuelve por el otro lado) } */
let casa;
const LISTA = { pared: 'paredes', hueco: 'huecos', sala: 'salas', mueble: 'muebles', escalera: 'escaleras' };
const obj = (k, id) => k && casa[LISTA[k]]?.find(o => o.id === id);
const plantaIdx = id => casa.plantas.findIndex(p => p.id === id);
const base = i => casa.plantas.slice(0, i).reduce((s, p) => s + p.alto, 0);
const largo = w => Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
const paredDe = h => casa.paredes.find(w => w.id === h.pared);
/** Ancho de cada marco (a cada lado) de un hueco: el ancho del hueco lo incluye; la hoja es lo que queda en medio */
const marcoDe = h => h.marco ?? 0.04;
const plantaDe = (k, o) => k === 'hueco' ? paredDe(o)?.p : o.p;
/** Ventanas: cómo es (estilo) y dónde tiene el poyete. Sin elegir: de dos hojas y con poyete a los dos lados */
const ESTILOS_V = { una: 'Una hoja', dos: 'Dos hojas', corredera: 'Corredera', fija: 'Fija' };
const POYETES = { no: 'Sin poyete', dentro: 'Por dentro', fuera: 'Por fuera', ambos: 'Los dos lados' };
const estiloDe = h => ESTILOS_V[h.estilo] ? h.estilo : 'dos';
const poyeteDe = h => POYETES[h.poyete] ? h.poyete : 'ambos';
/** Hacia qué lado de la pared queda la casa (1: el de la normal (-uy, ux); -1: el otro), mirando qué habitación hay a cada lado */
function ladoDentro(h) {
  const w = paredDe(h);
  if (!w) return 1;
  const { ux, uy, cx: x, cy: y } = huecoPos(h, w), d = w.g / 2 + 0.25;
  const ss = casa.salas.filter(s => s.p === w.p && !s.exterior && !s.piscina);
  const en = (px, py) => ss.some(s => dentro(px, py, s.pts));
  const mas = en(x - uy * d, y + ux * d), menos = en(x + uy * d, y - ux * d);
  const l = mas && !menos ? 1 : menos && !mas ? -1 : 1;
  return h.poyInv ? -l : l;
}

function casaVacia() { const p = uid(); return { v: 1, plantas: [{ id: p, nombre: 'Planta baja', alto: 2.6 }], paredes: [], huecos: [], salas: [], muebles: [], escaleras: [] }; }
function cargar() {
  try {
    const c = JSON.parse(localStorage.getItem('arq.casa'));
    if (c && Array.isArray(c.plantas) && c.plantas.length) { for (const k of Object.values(LISTA)) c[k] ||= []; return c; }
  } catch { }
  return null;
}
let timerGuardar;
function guardar() {
  clearTimeout(timerGuardar);
  timerGuardar = setTimeout(() => { try { localStorage.setItem('arq.casa', JSON.stringify(casa)); } catch { toast('No se pudo guardar'); } window.cambioLocal?.(); }, 250);
}

/* ---------- Deshacer ---------- */
const pasado = [], futuro = [];
function antes() {
  pasado.push(JSON.stringify(casa));
  if (pasado.length > 150) pasado.shift();
  futuro.length = 0;
  botonesHistoria();
}
function viajar(de, a) {
  if (!de.length) return;
  a.push(JSON.stringify(casa));
  casa = JSON.parse(de.pop());
  if (plantaIdx(plantaId) < 0) plantaId = casa.plantas[0].id;
  if (sel && !obj(sel.k, sel.id)) sel = null;
  guardar(); pintarTodo();
}
function botonesHistoria() { $('#deshacer').disabled = !pasado.length; $('#rehacer').disabled = !futuro.length; }

/* ---------- Geometría ---------- */
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
function proyectar(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1e-9;
  const t = ((px - x1) * dx + (py - y1) * dy) / L2, tc = Math.max(0, Math.min(1, t));
  const qx = x1 + dx * tc, qy = y1 + dy * tc;
  return { t, tc, d: Math.hypot(px - qx, py - qy), qx, qy };
}
function dentro(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const area = pts => Math.abs(pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
const centro = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
/** Un punto del plano en las coordenadas del objeto (u a lo ancho, v hacia el frente) */
function aLocal(o, x, y) {
  const r = o.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), dx = x - o.x, dy = y - o.y;
  return [c * dx + s * dy, -s * dx + c * dy];
}
function deLocal(o, u, v) {
  const r = o.rot * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  return [o.x + c * u - s * v, o.y + s * u + c * v];
}
const esquinas = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => deLocal(o, a * o.an / 2, b * o.fo / 2));
const enRect = (o, x, y, m = 0) => { const [u, v] = aLocal(o, x, y); return Math.abs(u) <= o.an / 2 + m && Math.abs(v) <= o.fo / 2 + m; };
/** Puntos de un hueco: centro, y extremos a lo largo de la pared */
function huecoPos(h, w = paredDe(h)) {
  const L = largo(w) || 1, ux = (w.x2 - w.x1) / L, uy = (w.y2 - w.y1) / L;
  return { ux, uy, cx: w.x1 + ux * h.t, cy: w.y1 + uy * h.t, L };
}
const paredesPlanta = (p = plantaId) => casa.paredes.filter(w => w.p === p);

/* ---------- Crear cosas ---------- */
/** Pared de A a B. Si ya hay paredes encima (en la misma línea), solo se crean los trozos que faltan. */
function crearPared(x1, y1, x2, y2, g = 0.12) {
  const L = dist(x1, y1, x2, y2);
  if (L < 0.05) return [];
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L;
  let tramos = [[0, L]];
  for (const w of paredesPlanta()) {
    const d1 = Math.abs((w.x1 - x1) * uy - (w.y1 - y1) * ux), d2 = Math.abs((w.x2 - x1) * uy - (w.y2 - y1) * ux);
    if (d1 > 0.02 || d2 > 0.02) continue;
    let a = (w.x1 - x1) * ux + (w.y1 - y1) * uy, b = (w.x2 - x1) * ux + (w.y2 - y1) * uy;
    if (a > b) [a, b] = [b, a];
    tramos = tramos.flatMap(([s, e]) => [[s, Math.min(e, a)], [Math.max(s, b), e]].filter(([p, q]) => q - p > 0.05));
  }
  return tramos.map(([s, e]) => {
    const w = { id: uid(), p: plantaId, x1: rr(x1 + ux * s), y1: rr(y1 + uy * s), x2: rr(x1 + ux * e), y2: rr(y1 + uy * e), g };
    casa.paredes.push(w);
    return w;
  });
}
const COLORES_SUELO = ['#c8a27a', '#d9d2c3', '#a9b4bf', '#b5c99a', '#d8b4a0', '#9c8b7a'];
function crearHabitacion(xa, ya, xb, yb, nombre) {
  const [a, b, c, d] = [Math.min(xa, xb), Math.max(xa, xb), Math.min(ya, yb), Math.max(ya, yb)];
  if (b - a < 0.4 || d - c < 0.4) return null;
  crearPared(a, c, b, c); crearPared(b, c, b, d); crearPared(b, d, a, d); crearPared(a, d, a, c);
  const n = casa.salas.filter(s => s.p === plantaId).length;
  const s = { id: uid(), p: plantaId, nombre: nombre || `Habitación ${n + 1}`, pts: [[a, c], [b, c], [b, d], [a, d]], color: COLORES_SUELO[n % COLORES_SUELO.length] };
  casa.salas.push(s);
  return s;
}
/** Hueco (puerta, ventana o paso) en la pared más cercana al punto */
function crearHueco(tipo, x, y, w = null) {
  if (!w) {
    let mejor = null;
    for (const p of paredesPlanta()) { const r = proyectar(x, y, p.x1, p.y1, p.x2, p.y2); if (r.d < 0.6 && (!mejor || r.d < mejor.d)) mejor = { ...r, w: p }; }
    if (!mejor) return toast('Toca encima de una pared'), null;
    w = mejor.w;
  }
  const D = HUECOS[tipo], L = largo(w);
  if (L < D.an + 0.1) return toast('Esa pared es demasiado corta'), null;
  const t = proyectar(x, y, w.x1, w.y1, w.x2, w.y2).tc * L;
  const h = { id: uid(), pared: w.id, tipo, t: rr(Math.max(D.an / 2 + 0.05, Math.min(L - D.an / 2 - 0.05, t))), an: D.an, al: D.al, base: D.base, lado: 1, inv: false };
  if (D.marco) h.marco = D.marco;
  casa.huecos.push(h);
  return h;
}
function crearMueble(tipo, x, y, p = plantaId, rot = 0) {
  const C = CATALOGO[tipo];
  const m = { id: uid(), p, tipo, x: rr(x), y: rr(y), rot, an: C.an, fo: C.fo, al: C.al, color: C.c };
  casa.muebles.push(m);
  return m;
}
function crearEscalera(x, y) {
  const i = plantaIdx(plantaId);
  if (i === casa.plantas.length - 1) { casa.plantas.push({ id: uid(), nombre: `Planta ${i + 1}`, alto: 2.6 }); toast(`Creada la planta ${i + 1}`); }
  const e = { id: uid(), p: plantaId, x: redondear(x, 0.05), y: redondear(y, 0.05), rot: 0, an: 0.9, fo: 3.2 };
  casa.escaleras.push(e);
  return e;
}
/** Escalera en U: dos tramos paralelos (cada uno la mitad del ancho) y un rellano al fondo */
const rellanoDe = e => Math.min(e.an / 2, e.fo * 0.45);
const ladoPrimero = e => (e.giro || -1) < 0 ? -1 : 1;   // en qué mitad (u < 0 o u > 0) está el primer tramo
/** Lo que has subido en un punto de la escalera (0 abajo, 1 arriba), o null fuera de ella */
function fracEscalera(e, x, y) {
  if (!enRect(e, x, y)) return null;
  const [u, v] = aLocal(e, x, y), vv = Math.max(0, Math.min(e.fo, v + e.fo / 2));
  if (e.forma !== 'u') return vv / e.fo;
  const L = e.fo - rellanoDe(e);
  if (vv >= L) return 0.5;
  return Math.sign(u || ladoPrimero(e)) === ladoPrimero(e) ? 0.5 * vv / L : 0.5 + 0.5 * (L - vv) / L;
}
function borrar(k, id) {
  const o = obj(k, id);
  if (!o) return;
  casa[LISTA[k]] = casa[LISTA[k]].filter(x => x !== o);
  if (k === 'pared') casa.huecos = casa.huecos.filter(h => h.pared !== id);
}
/** Paredes que quedan sobre el borde de una sala (las que se mueven o se borran con ella) */
function paredesDeSala(s) {
  const enBorde = (x, y) => s.pts.some((p, i) => proyectar(x, y, p[0], p[1], ...s.pts[(i + 1) % s.pts.length]).d < 0.02);
  return casa.paredes.filter(w => w.p === s.p && enBorde(w.x1, w.y1) && enBorde(w.x2, w.y2)
    && enBorde((w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2));
}

/** Tu casa (mi-casa.js), copiada para poder cambiarla */
const miCasa = () => { const c = JSON.parse(JSON.stringify(window.MI_CASA)); if (c.medidas === 4) v16(c); return c; };

/* ---------- Casa de ejemplo ---------- */
function ejemplo() {
  casa = casaVacia();
  plantaId = casa.plantas[0].id;
  const salon = crearHabitacion(0, 0, 6, 5, 'Salón');
  const cocina = crearHabitacion(6, 0, 10, 3, 'Cocina');
  const bano = crearHabitacion(6, 3, 10, 5, 'Baño');
  const dorm = crearHabitacion(0, 5, 5, 9, 'Dormitorio');
  const pasillo = crearHabitacion(5, 5, 10, 9, 'Estudio');
  salon.color = '#c8a27a'; cocina.color = '#d9d2c3'; bano.color = '#a9c4d4'; dorm.color = '#b9906a'; pasillo.color = '#c8a27a';
  crearHueco('puerta', 3, 0); crearHueco('ventana', 1.4, 0); crearHueco('ventana', 4.6, 0);
  crearHueco('paso', 6, 1.5); crearHueco('puerta', 6, 4);
  crearHueco('ventana', 8, 0); crearHueco('ventana', 10, 4);
  crearHueco('puerta', 2.5, 5); crearHueco('puerta', 5.5, 5);
  crearHueco('ventana', 0, 7); crearHueco('ventana', 2.5, 9); crearHueco('ventana', 7.5, 9);
  for (const h of casa.huecos) { const w = paredDe(h); if (h.tipo === 'puerta' && Math.abs(w.y1 - 5) < 0.01) h.lado = -1; }
  crearMueble('sofa', 3, 4.3, plantaId, 180); crearMueble('tele', 3, 1.0, plantaId, 0); crearMueble('alfombra', 3, 2.9);
  crearMueble('mesa', 1.3, 2.6, plantaId, 90); crearMueble('silla', 0.6, 2.2, plantaId, 270); crearMueble('silla', 0.6, 3.0, plantaId, 270);
  crearMueble('silla', 2.0, 2.2, plantaId, 90); crearMueble('silla', 2.0, 3.0, plantaId, 90); crearMueble('planta', 5.6, 0.45);
  crearMueble('encimera', 7.6, 0.4, plantaId, 0); crearMueble('cocina', 8.5, 0.4); crearMueble('fregadero', 9.2, 0.4); crearMueble('nevera', 9.6, 2.4, plantaId, 270);
  crearMueble('mesa-redonda', 7.8, 1.9);
  crearMueble('inodoro', 9.65, 3.6, plantaId, 270); crearMueble('lavabo', 8.2, 3.3); crearMueble('ducha', 9.5, 4.5, plantaId, 270);
  crearMueble('cama', 2.5, 7.9, plantaId, 180); crearMueble('mesilla', 1.4, 8.6, plantaId, 180); crearMueble('mesilla', 3.6, 8.6, plantaId, 180);
  crearMueble('armario', 4.6, 6.6, plantaId, 270);
  crearMueble('escritorio', 9.6, 7, plantaId, 270); crearMueble('silla', 9.0, 7, plantaId, 90); crearMueble('estanteria', 7.5, 5.3); crearMueble('sillon', 6.2, 8.1, plantaId, 45);
  return casa;
}

/* ---------- Vista del plano ---------- */
const cv = $('#plano'), cx = cv.getContext('2d');
let W = 0, H = 0, dpr = 1;
let vista = (() => { try { return JSON.parse(localStorage.getItem('arq.vista')) || null; } catch { return null; } })() || { x: 5, y: 4.5, s: 45 };
const aPant = (x, y) => [(x - vista.x) * vista.s + W / 2, (y - vista.y) * vista.s + H / 2];
const aMundo = (px, py) => [(px - W / 2) / vista.s + vista.x, (py - H / 2) / vista.s + vista.y];
let plantaId, herramienta = 'mover', sel = null, gesto = null, cursor = null;
let colores = {};
function leerColores() {
  const st = getComputedStyle(document.documentElement), v = n => st.getPropertyValue(n).trim();
  colores = { fondo: v('--plano'), rejilla: v('--rejilla'), rejilla2: v('--rejilla2'), pared: v('--pared'), texto: v('--texto-plano'), sel: v('--sel'), cristal: v('--cristal'), fantasma: v('--fantasma') };
}
function ajustar() {
  const r = cv.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 3); W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  dibujar();
}
function encuadrar() {
  const pts = [];
  for (const w of paredesPlanta()) pts.push([w.x1, w.y1], [w.x2, w.y2]);
  for (const m of casa.muebles.filter(m => m.p === plantaId)) pts.push([m.x, m.y]);
  if (!pts.length) { vista = { x: 0, y: 0, s: 45 }; return dibujar(); }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  vista = { x: (a + b) / 2, y: (c + d) / 2, s: Math.max(10, Math.min(160, Math.min((W - 40) / (b - a + 1), (H - 40) / (d - c + 1)))) };
  dibujar();
}

const linea = (x1, y1, x2, y2) => { cx.beginPath(); cx.moveTo(...aPant(x1, y1)); cx.lineTo(...aPant(x2, y2)); cx.stroke(); };
function poligono(pts) { cx.beginPath(); pts.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...aPant(p[0], p[1]))); cx.closePath(); }
function texto(t, x, y, { tam = 12, color = colores.texto, peso = 400, fondo = null } = {}) {
  cx.font = `${peso} ${tam}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const [px, py] = aPant(x, y);
  if (fondo) { const w = cx.measureText(t).width + 8; cx.fillStyle = fondo; cx.beginPath(); cx.roundRect(px - w / 2, py - tam * 0.75, w, tam * 1.5, 4); cx.fill(); }
  cx.fillStyle = color; cx.fillText(t, px, py);
}
function quadPared(w, x1 = w.x1, y1 = w.y1, x2 = w.x2, y2 = w.y2, g = w.g) {
  const L = dist(x1, y1, x2, y2) || 1, nx = -(y2 - y1) / L * g / 2, ny = (x2 - x1) / L * g / 2;
  return [[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]];
}
const esSel = (k, id) => sel && sel.k === k && sel.id === id;

function dibujar() {
  if (!W) return;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = colores.fondo; cx.fillRect(0, 0, W, H);
  // Rejilla: cada 0,5 m (o 1 m de lejos) y más marcada cada metro (o cada 5)
  const paso = vista.s > 30 ? 0.5 : 1, fuerte = vista.s > 30 ? 1 : 5;
  const [x0, y0] = aMundo(0, 0), [x1, y1] = aMundo(W, H);
  cx.lineWidth = 1;
  for (let x = Math.floor(x0 / paso) * paso; x <= x1; x += paso) { cx.strokeStyle = Math.abs(x / fuerte - Math.round(x / fuerte)) < 1e-6 ? colores.rejilla2 : colores.rejilla; const px = Math.round(aPant(x, 0)[0]) + 0.5; cx.beginPath(); cx.moveTo(px, 0); cx.lineTo(px, H); cx.stroke(); }
  for (let y = Math.floor(y0 / paso) * paso; y <= y1; y += paso) { cx.strokeStyle = Math.abs(y / fuerte - Math.round(y / fuerte)) < 1e-6 ? colores.rejilla2 : colores.rejilla; const py = Math.round(aPant(0, y)[1]) + 0.5; cx.beginPath(); cx.moveTo(0, py); cx.lineTo(W, py); cx.stroke(); }

  const i = plantaIdx(plantaId), abajo = casa.plantas[i - 1];
  // La planta de abajo, en tenue, para calcar encima
  if (abajo) {
    cx.fillStyle = colores.fantasma;
    for (const w of casa.paredes.filter(w => w.p === abajo.id)) { poligono(quadPared(w)); cx.fill(); }
  }
  // Salas
  for (const s of casa.salas.filter(s => s.p === plantaId)) {
    poligono(s.pts); cx.fillStyle = s.color + (esSel('sala', s.id) ? 'aa' : '66'); cx.fill();
    if (s.piscina) { cx.strokeStyle = '#2b7fb0'; cx.lineWidth = 2; cx.stroke(); }
  }
  // Escaleras (las de esta planta y, en discontinuo, las que suben desde abajo)
  for (const e of casa.escaleras.filter(e => e.p === plantaId || (abajo && e.p === abajo.id))) dibujarEscalera(e, e.p !== plantaId);
  // Muebles
  for (const m of casa.muebles.filter(m => m.p === plantaId)) dibujarMueble(m);
  // Paredes y huecos
  for (const w of paredesPlanta()) { poligono(quadPared(w)); cx.fillStyle = esSel('pared', w.id) ? colores.sel : colores.pared; cx.fill(); }
  for (const h of casa.huecos) { const w = paredDe(h); if (w && w.p === plantaId) dibujarHueco(h, w); }
  // Nombres de las salas encima de todo
  for (const s of casa.salas.filter(s => s.p === plantaId)) {
    const [x, y] = centro(s.pts);
    texto(s.nombre, x, y - 10 / vista.s, { tam: 13, peso: 700, fondo: colores.fondo + 'cc' });
    texto(`${num(area(s.pts))} m²`, x, y + 9 / vista.s, { tam: 11, fondo: colores.fondo + 'cc' });
  }
  // Medidas de las paredes (si hay sitio)
  if (vista.s > 28) for (const w of paredesPlanta()) {
    const L = largo(w);
    if (L * vista.s < 40) continue;
    const nx = -(w.y2 - w.y1) / L, ny = (w.x2 - w.x1) / L, o = w.g / 2 + 9 / vista.s;
    texto(metros(L), (w.x1 + w.x2) / 2 + nx * o, (w.y1 + w.y2) / 2 + ny * o, { tam: 10, color: esSel('pared', w.id) ? colores.sel : colores.texto + '99' });
  }
  dibujarSeleccion();
  dibujarGesto();
}
function dibujarHueco(h, w) {
  const { ux, uy, cx: hx, cy: hy } = huecoPos(h, w), g = w.g + 2 / vista.s;
  const a = [hx - ux * h.an / 2, hy - uy * h.an / 2], b = [hx + ux * h.an / 2, hy + uy * h.an / 2];
  poligono(quadPared(w, ...a, ...b, g)); cx.fillStyle = colores.fondo; cx.fill();
  const marcado = esSel('hueco', h.id);
  cx.strokeStyle = marcado ? colores.sel : colores.pared; cx.lineWidth = marcado ? 2.5 : 1.5;
  if (h.tipo === 'ventana') {
    poligono(quadPared(w, ...a, ...b, w.g * 0.6)); cx.fillStyle = colores.cristal; cx.fill(); cx.stroke();
    linea(...a, ...b);
    const es = estiloDe(h), py = poyeteDe(h), nx = -uy, ny = ux;
    if (es === 'dos') { const m = w.g * 0.3; linea(hx - nx * m, hy - ny * m, hx + nx * m, hy + ny * m); }
    if (py !== 'no') {
      const ld = ladoDentro(h), lados = py === 'ambos' ? [1, -1] : [py === 'dentro' ? ld : -ld], o = w.g / 2 + 0.05;
      for (const s of lados) linea(a[0] - ux * 0.03 + nx * o * s, a[1] - uy * 0.03 + ny * o * s, b[0] + ux * 0.03 + nx * o * s, b[1] + uy * 0.03 + ny * o * s);
    }
  } else if (h.tipo === 'corredera') {
    // Dos hojas de cristal, una delante de la otra
    const m = [hx, hy], nx = -uy * w.g * 0.18, ny = ux * w.g * 0.18;
    for (const [p, q, s] of [[a, [m[0] + ux * 0.05, m[1] + uy * 0.05], 1], [[m[0] - ux * 0.05, m[1] - uy * 0.05], b, -1]]) {
      poligono(quadPared(w, p[0] + nx * s, p[1] + ny * s, q[0] + nx * s, q[1] + ny * s, w.g * 0.22)); cx.fillStyle = colores.cristal; cx.fill(); cx.stroke();
    }
  } else if (h.tipo === 'puerta') {
    const mc = marcoDe(h), hoja = h.an - 2 * mc, sg = h.inv ? -1 : 1;
    const [hx0, hy0] = h.inv ? [b[0] - ux * mc, b[1] - uy * mc] : [a[0] + ux * mc, a[1] + uy * mc];
    const [jx, jy] = [hx0 + ux * hoja * sg, hy0 + uy * hoja * sg], nx = -uy * h.lado, ny = ux * h.lado;
    const ex = hx0 + nx * hoja, ey = hy0 + ny * hoja;
    linea(hx0, hy0, ex, ey);
    const a0 = Math.atan2(ey - hy0, ex - hx0); let d = Math.atan2(jy - hy0, jx - hx0) - a0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    cx.setLineDash([4, 3]); cx.beginPath();
    for (let k = 0; k <= 16; k++) { const an = a0 + d * k / 16; cx[k ? 'lineTo' : 'moveTo'](...aPant(hx0 + Math.cos(an) * hoja, hy0 + Math.sin(an) * hoja)); }
    cx.stroke(); cx.setLineDash([]);
  } else {
    cx.setLineDash([3, 3]); linea(...a, ...b); cx.setLineDash([]);
  }
  // Las jambas
  cx.lineWidth = 2; cx.strokeStyle = marcado ? colores.sel : colores.pared;
  for (const [px, py] of [a, b]) linea(px - uy * w.g / 2, py + ux * w.g / 2, px + uy * w.g / 2, py - ux * w.g / 2);
}
/** Dónde queda la cama de abajo de una cama canguro abierta: al lado (hacia su derecha) */
const abajoDe = m => m.abajo || { u: m.an + 0.03, v: 0, r: 0 };
const xyCanguro = m => { const a = abajoDe(m), [x, y] = deLocal(m, a.u, a.v); return { x, y, rot: ((m.rot + (a.r || 0)) % 360 + 360) % 360 }; };
function dibujarMueble(m) {
  const C = CATALOGO[m.tipo] || CATALOGO.bloque, marcado = esSel('mueble', m.id);
  poligono(esquinas(m)); cx.fillStyle = m.color + (m.tipo === 'alfombra' ? '88' : 'dd'); cx.fill();
  cx.strokeStyle = marcado ? colores.sel : colores.pared + '99'; cx.lineWidth = marcado ? 2.5 : 1; cx.stroke();
  // El frente, más marcado
  const [f1, f2] = [deLocal(m, -m.an / 2, m.fo / 2), deLocal(m, m.an / 2, m.fo / 2)];
  cx.lineWidth = marcado ? 3 : 2; linea(...f1, ...f2);
  if (m.tipo === 'cama-canguro' && m.abierta) {
    const o = { ...m, ...xyCanguro(m) };
    poligono(esquinas(o)); cx.fillStyle = m.color + '99'; cx.fill(); cx.setLineDash([5, 4]); cx.lineWidth = 1.5; cx.stroke(); cx.setLineDash([]);
  }
  const tam = Math.min(m.an, m.fo) * vista.s * 0.6;
  if (tam > 9 && m.tipo !== 'alfombra') { cx.font = `${Math.min(tam, 30)}px system-ui, sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(C.e, ...aPant(m.x, m.y)); }
}
function dibujarEscalera(e, deAbajo) {
  const marcado = esSel('escalera', e.id), pl = casa.plantas[plantaIdx(e.p)];
  poligono(esquinas(e));
  if (!deAbajo) { cx.fillStyle = colores.fondo; cx.fill(); }
  cx.strokeStyle = marcado ? colores.sel : colores.pared; cx.lineWidth = marcado ? 2.5 : 1.5;
  if (deAbajo) cx.setLineDash([5, 4]);
  cx.stroke();
  const flecha = (pts) => {
    cx.lineWidth = 2; cx.beginPath(); pts.forEach(([u, v], i) => cx[i ? 'lineTo' : 'moveTo'](...aPant(...deLocal(e, u, v)))); cx.stroke();
    const [[ua, va], [ub, vb]] = pts.slice(-2), d = Math.hypot(ub - ua, vb - va) || 1, dx = (ub - ua) / d, dy = (vb - va) / d;
    for (const s of [1, -1]) linea(...deLocal(e, ub - dx * 0.25 + dy * 0.15 * s, vb - dy * 0.25 - dx * 0.15 * s), ...deLocal(e, ub, vb));
  };
  if (e.forma === 'u') {
    const s1 = ladoPrimero(e), L = e.fo - rellanoDe(e), n = Math.max(2, Math.round(pl.alto / 2 / 0.18));
    for (const lado of [s1, -s1]) {
      const [u0, u1] = lado < 0 ? [-e.an / 2, 0] : [0, e.an / 2];
      for (let k = 1; k < n; k++) { const v = -e.fo / 2 + L * k / n; linea(...deLocal(e, u0, v), ...deLocal(e, u1, v)); }
    }
    linea(...deLocal(e, 0, -e.fo / 2), ...deLocal(e, 0, -e.fo / 2 + L));
    linea(...deLocal(e, -e.an / 2, -e.fo / 2 + L), ...deLocal(e, e.an / 2, -e.fo / 2 + L));
    const a = s1 * e.an / 4, c = e.fo / 2 - rellanoDe(e) / 2;
    flecha([[a, -e.fo / 2 + 0.12], [a, c], [-a, c], [-a, -e.fo / 2 + 0.12]]);
    cx.setLineDash([]);
    if (!deAbajo) texto('sube', ...deLocal(e, a, -e.fo / 2 - 12 / vista.s), { tam: 10 });
  } else {
    const n = Math.max(2, Math.round(pl.alto / 0.18));
    for (let k = 1; k < n; k++) { const v = -e.fo / 2 + e.fo * k / n; linea(...deLocal(e, -e.an / 2, v), ...deLocal(e, e.an / 2, v)); }
    flecha([[0, -e.fo / 2 + 0.15], [0, e.fo / 2 - 0.15]]);
    cx.setLineDash([]);
    if (!deAbajo) texto('sube', ...deLocal(e, 0, -e.fo / 2 - 12 / vista.s), { tam: 10 });
  }
}
/* Asas del elemento elegido: puntos que se pueden arrastrar */
const R_ASA = TACTIL ? 12 : 8;
function asas() {
  const o = sel && obj(sel.k, sel.id);
  if (!o) return [];
  if (sel.k === 'pared') return [{ h: 'a', x: o.x1, y: o.y1 }, { h: 'b', x: o.x2, y: o.y2 }];
  if (sel.k === 'sala') return o.pts.map((p, i) => ({ h: i, x: p[0], y: p[1] }));
  if (sel.k === 'mueble' || sel.k === 'escalera') {
    const [tx, ty] = deLocal(o, o.an / 2, o.fo / 2), [rx, ry] = deLocal(o, 0, -o.fo / 2 - 28 / vista.s);
    return [{ h: 'tam', x: tx, y: ty }, { h: 'rot', x: rx, y: ry }];
  }
  return [];
}
function dibujarSeleccion() {
  for (const a of asas()) {
    const [px, py] = aPant(a.x, a.y);
    cx.beginPath(); cx.arc(px, py, R_ASA * 0.7, 0, Math.PI * 2);
    cx.fillStyle = a.h === 'rot' ? colores.fondo : colores.sel; cx.fill();
    cx.strokeStyle = colores.sel; cx.lineWidth = 2; cx.stroke();
    if (a.h === 'rot') { cx.font = `${R_ASA}px system-ui`; cx.fillStyle = colores.sel; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('↻', px, py + 1); }
  }
}
function dibujarGesto() {
  if (gesto?.tipo === 'pared') {
    const { a, b } = gesto;
    poligono(quadPared({ g: 0.12 }, a[0], a[1], b[0], b[1])); cx.fillStyle = colores.sel; cx.fill();
    texto(metros(dist(...a, ...b)), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 16 / vista.s, { tam: 12, peso: 700, fondo: colores.fondo });
  } else if (gesto?.tipo === 'rect') {
    const { a, b } = gesto;
    poligono([[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]);
    cx.fillStyle = colores.sel + '33'; cx.fill(); cx.strokeStyle = colores.sel; cx.lineWidth = 3; cx.stroke();
    texto(`${metros(Math.abs(b[0] - a[0]))} × ${metros(Math.abs(b[1] - a[1]))}`, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { tam: 13, peso: 700, fondo: colores.fondo });
  } else if (gesto?.tipo === 'arrastre' && gesto.movido && gesto.etiqueta) {
    texto(gesto.etiqueta.t, gesto.etiqueta.x, gesto.etiqueta.y, { tam: 12, peso: 700, fondo: colores.fondo });
  }
  if (cursor && (herramienta === 'pared' || herramienta === 'habitacion') && !gesto) {
    const [px, py] = aPant(...cursor);
    cx.strokeStyle = colores.sel; cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(px - 8, py); cx.lineTo(px + 8, py); cx.moveTo(px, py - 8); cx.lineTo(px, py + 8); cx.stroke();
  }
}

/* ---------- Tocar y arrastrar ---------- */
const tolerancia = () => (TACTIL ? 16 : 9) / vista.s;
/** Qué hay en un punto del plano (en orden de prioridad) */
function tocar(x, y) {
  const tol = tolerancia();
  for (const a of asas()) if (dist(x, y, a.x, a.y) * vista.s < R_ASA + 4) return { ...sel, h: a.h };
  for (const h of casa.huecos) {
    const w = paredDe(h);
    if (!w || w.p !== plantaId) continue;
    const { ux, uy, cx: hx, cy: hy } = huecoPos(h, w), dx = x - hx, dy = y - hy;
    if (Math.abs(dx * ux + dy * uy) < h.an / 2 && Math.abs(-dx * uy + dy * ux) < w.g / 2 + tol) return { k: 'hueco', id: h.id };
  }
  const ms = casa.muebles.filter(m => m.p === plantaId).reverse();
  for (const m of ms) if (m.tipo === 'cama-canguro' && m.abierta && enRect({ ...m, ...xyCanguro(m) }, x, y)) return { k: 'mueble', id: m.id, h: 'abajo' };
  for (const m of ms) if (m.tipo !== 'alfombra' && enRect(m, x, y)) return { k: 'mueble', id: m.id };
  for (const w of paredesPlanta()) if (proyectar(x, y, w.x1, w.y1, w.x2, w.y2).d < w.g / 2 + tol) return { k: 'pared', id: w.id };
  for (const e of casa.escaleras.filter(e => e.p === plantaId)) if (enRect(e, x, y)) return { k: 'escalera', id: e.id };
  for (const m of ms) if (enRect(m, x, y)) return { k: 'mueble', id: m.id };
  for (const s of casa.salas.filter(s => s.p === plantaId).reverse()) if (dentro(x, y, s.pts)) return { k: 'sala', id: s.id };
  return null;
}
/** Extremos de pared y vértices de sala que están justo en (x, y): se mueven juntos */
function puntosEn(x, y) {
  const r = [];
  for (const w of paredesPlanta()) {
    if (dist(w.x1, w.y1, x, y) < 0.005) r.push({ o: w, kx: 'x1', ky: 'y1' });
    if (dist(w.x2, w.y2, x, y) < 0.005) r.push({ o: w, kx: 'x2', ky: 'y2' });
  }
  for (const s of casa.salas.filter(s => s.p === plantaId)) for (const p of s.pts) if (dist(p[0], p[1], x, y) < 0.005) r.push({ o: p, kx: 0, ky: 1 });
  return r;
}
/** Ajuste: al extremo de una pared o vértice cercano (imán), si no a la rejilla; con "desde", también a la horizontal o vertical */
function ajustarPunto(x, y, { excluir = [], desde = null, rejilla = 0.1 } = {}) {
  const imán = (TACTIL ? 18 : 12) / vista.s;
  let mejor = null;
  const prueba = (px, py) => { const d = dist(x, y, px, py); if (d < imán && (!mejor || d < mejor.d)) mejor = { x: px, y: py, d }; };
  for (const w of paredesPlanta()) {
    if (!excluir.some(r => r.o === w && r.kx === 'x1')) prueba(w.x1, w.y1);
    if (!excluir.some(r => r.o === w && r.kx === 'x2')) prueba(w.x2, w.y2);
  }
  for (const s of casa.salas.filter(s => s.p === plantaId)) for (const p of s.pts) if (!excluir.some(r => r.o === p)) prueba(p[0], p[1]);
  if (mejor) return [mejor.x, mejor.y];
  let rx = redondear(x, rejilla), ry = redondear(y, rejilla);
  if (desde) { const alin = 10 / vista.s; if (Math.abs(x - desde[0]) < alin) rx = desde[0]; if (Math.abs(y - desde[1]) < alin) ry = desde[1]; }
  // Encima de una pared: el punto se queda en ella (para hacer uniones en T)
  for (const w of paredesPlanta()) {
    if (excluir.some(r => r.o === w)) continue;
    const p = proyectar(rx, ry, w.x1, w.y1, w.x2, w.y2);
    if (p.d < imán * 0.6 && p.tc > 0 && p.tc < 1) return [rr(p.qx), rr(p.qy)];
  }
  return [rx, ry];
}

const punteros = new Map();
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  try { cv.setPointerCapture(e.pointerId); } catch { }
  punteros.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (punteros.size === 2) {
    if (gesto?.tipo === 'arrastre' && gesto.movido) guardar();
    const [p1, p2] = [...punteros.values()];
    gesto = { tipo: 'pinza', d0: Math.hypot(p1.x - p2.x, p1.y - p2.y) || 1, s0: vista.s, w0: aMundo((p1.x + p2.x) / 2, (p1.y + p2.y) / 2) };
    return dibujar();
  }
  if (punteros.size > 2) return;
  const [x, y] = aMundo(e.offsetX, e.offsetY);
  const inicio = { px: e.offsetX, py: e.offsetY, x, y, vx: vista.x, vy: vista.y };
  if (e.button === 1 || e.button === 2) { gesto = { tipo: 'pan', ...inicio }; return; }
  if (herramienta === 'mover') {
    // Con la casa bloqueada no se tocan suelos ni escaleras, y las paredes solo se eligen (para ponerles puertas
    // o ventanas): arrastrarlas mueve la vista. Muebles, puertas y ventanas, como siempre.
    let t = tocar(x, y);
    if (t && bloqueado && t.k === 'escalera') t = null;
    if (t) {
      if (!esSel(t.k, t.id)) { sel = { k: t.k, id: t.id }; pintarPanel(); }
      gesto = bloqueado && (t.k === 'pared' || t.k === 'sala') ? { tipo: 'pan', ...inicio } : { tipo: 'arrastre', t, ...inicio, movido: false };
    } else {
      if (sel) { sel = null; pintarPanel(); }
      gesto = { tipo: 'pan', ...inicio };
    }
  } else if (herramienta === 'pared') {
    const a = ajustarPunto(x, y);
    gesto = { tipo: 'pared', a, b: a, ...inicio };
  } else if (herramienta === 'habitacion') {
    const a = ajustarPunto(x, y);
    gesto = { tipo: 'rect', a, b: a, ...inicio };
  } else gesto = { tipo: 'toque', ...inicio };
  dibujar();
});
cv.addEventListener('pointermove', e => {
  if (punteros.has(e.pointerId)) punteros.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  const [x, y] = aMundo(e.offsetX, e.offsetY);
  if (!gesto) { if (e.pointerType === 'mouse') { cursor = ajustarPunto(x, y); if (herramienta === 'pared' || herramienta === 'habitacion') dibujar(); } return; }
  const g = gesto;
  if (g.tipo === 'pinza') {
    const [p1, p2] = [...punteros.values()];
    if (!p2) return;
    vista.s = Math.max(8, Math.min(400, g.s0 * Math.hypot(p1.x - p2.x, p1.y - p2.y) / g.d0));
    const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
    vista.x = g.w0[0] - (mx - W / 2) / vista.s; vista.y = g.w0[1] - (my - H / 2) / vista.s;
    return dibujar();
  }
  const mov = Math.hypot(e.offsetX - g.px, e.offsetY - g.py);
  if (g.tipo === 'toque' && mov > 8) Object.assign(g, { tipo: 'pan' });
  if (g.tipo === 'pan') {
    vista.x = g.vx - (e.offsetX - g.px) / vista.s; vista.y = g.vy - (e.offsetY - g.py) / vista.s;
    return dibujar();
  }
  if (g.tipo === 'pared') { g.b = ajustarPunto(x, y, { desde: g.a }); return dibujar(); }
  if (g.tipo === 'rect') { g.b = ajustarPunto(x, y); return dibujar(); }
  if (g.tipo === 'arrastre') {
    if (!g.movido) {
      if (mov < (TACTIL ? 8 : 4)) return;
      antes(); g.movido = true; prepararArrastre(g);
    }
    arrastrar(g, x, y);
    dibujar();
  }
});
function soltar(e) {
  const estaba = punteros.has(e.pointerId);
  punteros.delete(e.pointerId);
  if (!estaba || !gesto) return;
  const g = gesto;
  if (g.tipo === 'pinza') { if (!punteros.size) gesto = null; guardarVista(); return; }
  gesto = null;
  if (g.tipo === 'pan') { guardarVista(); return dibujar(); }
  if (g.tipo === 'pared') {
    if (dist(...g.a, ...g.b) >= 0.1) { antes(); const ws = crearPared(...g.a, ...g.b); if (!ws.length) toast('Ahí ya hay pared'); guardar(); }
  } else if (g.tipo === 'rect') {
    antes();
    const s = crearHabitacion(...g.a, ...g.b);
    if (s) { sel = { k: 'sala', id: s.id }; elegirHerramienta('mover'); guardar(); } else pasado.pop(), botonesHistoria();
  } else if (g.tipo === 'toque') {
    const [x, y] = [g.x, g.y];
    antes();
    let nuevo = null;
    if (herramienta === 'puerta' || herramienta === 'ventana') { const h = crearHueco(herramienta, x, y); if (h) nuevo = { k: 'hueco', id: h.id }; }
    else if (herramienta === 'escalera') { const s = crearEscalera(x, y); nuevo = { k: 'escalera', id: s.id }; elegirHerramienta('mover'); }
    if (nuevo) { sel = nuevo; guardar(); pintarTodo(); } else { pasado.pop(); botonesHistoria(); }
    return;
  } else if (g.tipo === 'arrastre') {
    if (g.movido) guardar();
  }
  pintarPanel(); dibujar();
}
cv.addEventListener('pointerup', soltar);
cv.addEventListener('pointercancel', soltar);
cv.addEventListener('pointerleave', () => { cursor = null; if (!gesto) dibujar(); });
cv.addEventListener('wheel', e => {
  e.preventDefault();
  zoomEn(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY);
}, { passive: false });
function zoomEn(f, px = W / 2, py = H / 2) {
  const [wx, wy] = aMundo(px, py);
  vista.s = Math.max(8, Math.min(400, vista.s * f));
  vista.x = wx - (px - W / 2) / vista.s; vista.y = wy - (py - H / 2) / vista.s;
  guardarVista(); dibujar();
}
let timerVista;
const guardarVista = () => { clearTimeout(timerVista); timerVista = setTimeout(() => { try { localStorage.setItem('arq.vista', JSON.stringify(vista)); } catch { } }, 300); };

/** Al empezar a arrastrar: qué puntos se mueven y desde dónde */
function prepararArrastre(g) {
  const { t } = g, o = obj(t.k, t.id);
  g.o = o;
  if (t.k === 'pared' && (t.h === 'a' || t.h === 'b')) {
    const [x, y] = t.h === 'a' ? [o.x1, o.y1] : [o.x2, o.y2];
    g.refs = puntosEn(x, y); g.otro = t.h === 'a' ? [o.x2, o.y2] : [o.x1, o.y1];
  } else if (t.k === 'pared') {
    g.refs = [...puntosEn(o.x1, o.y1), ...puntosEn(o.x2, o.y2)];
  } else if (t.k === 'sala' && typeof t.h === 'number') {
    const p = o.pts[t.h]; g.refs = puntosEn(p[0], p[1]);
  } else if (t.k === 'sala') {
    const refs = [];
    for (const w of paredesDeSala(o)) refs.push(...puntosEn(w.x1, w.y1), ...puntosEn(w.x2, w.y2));
    for (const p of o.pts) refs.push(...puntosEn(p[0], p[1]));
    for (const m of [...casa.muebles, ...casa.escaleras]) if (m.p === o.p && dentro(m.x, m.y, o.pts)) refs.push({ o: m, kx: 'x', ky: 'y' });
    g.refs = refs;
  } else if (t.h === 'abajo') {
    const c = xyCanguro(o); g.refs = []; g.dx = c.x - g.x; g.dy = c.y - g.y;
  } else if (t.h === 'tam' || t.h === 'rot') {
    g.refs = [];
  } else if (t.k === 'mueble' || t.k === 'escalera') g.refs = [{ o, kx: 'x', ky: 'y' }];
  else g.refs = [];
  // Cada punto una sola vez
  const dedup = [];
  for (const r of g.refs) if (!dedup.some(q => q.o === r.o && q.kx === r.kx)) dedup.push(r);
  g.refs = dedup.map(r => ({ ...r, x0: r.o[r.kx], y0: r.o[r.ky] }));
}
function moverRefs(g, dx, dy) { for (const r of g.refs) { r.o[r.kx] = rr(r.x0 + dx); r.o[r.ky] = rr(r.y0 + dy); } }
function arrastrar(g, x, y) {
  const { t, o } = g;
  g.etiqueta = null;
  if (t.k === 'pared' && (t.h === 'a' || t.h === 'b')) {
    const [nx, ny] = ajustarPunto(x, y, { excluir: g.refs, desde: g.otro });
    moverRefs(g, nx - g.refs[0].x0, ny - g.refs[0].y0);
    g.etiqueta = { t: metros(largo(o)), x: nx, y: ny - 22 / vista.s };
  } else if (t.k === 'sala' && typeof t.h === 'number') {
    const [nx, ny] = ajustarPunto(x, y, { excluir: g.refs });
    moverRefs(g, nx - g.refs[0].x0, ny - g.refs[0].y0);
  } else if (t.k === 'hueco') {
    const w = paredDe(o), L = largo(w);
    o.t = redondear(Math.max(o.an / 2, Math.min(L - o.an / 2, proyectar(x, y, w.x1, w.y1, w.x2, w.y2).tc * L)), 0.05);
    g.etiqueta = { t: `${metros(o.t - o.an / 2)} · ${metros(L - o.t - o.an / 2)}`, x, y: y - 24 / vista.s };
  } else if (t.h === 'abajo') {
    const [u, v] = aLocal(o, x + g.dx, y + g.dy), r = abajoDe(o).r || 0;
    o.abajo = { u: redondear(u, 0.05), v: redondear(v, 0.05), r };
  } else if (t.h === 'tam') {
    const [u, v] = aLocal(o, x, y);
    o.an = Math.max(0.1, redondear(Math.abs(u) * 2, 0.05)); o.fo = Math.max(0.1, redondear(Math.abs(v) * 2, 0.05));
    g.etiqueta = { t: `${metros(o.an)} × ${metros(o.fo)}`, x, y: y - 24 / vista.s };
  } else if (t.h === 'rot') {
    o.rot = (Math.round((Math.atan2(y - o.y, x - o.x) * 180 / Math.PI + 90) / 15) * 15 + 360) % 360;
    g.etiqueta = { t: `${o.rot}°`, x, y: y - 24 / vista.s };
  } else {
    const p = t.k === 'mueble' || t.k === 'escalera' ? 0.05 : 0.1;
    moverRefs(g, redondear(x - g.x, p), redondear(y - g.y, p));
  }
}

/* ---------- Panel de lo elegido (también se usa en 3D) ---------- */
const campoNum = (c, label, v, unidad = 'm') => `<label class="campo"><span>${label}</span><span class="entrada"><input data-c="${c}" type="text" inputmode="decimal" value="${num(v)}" autocomplete="off"><small>${unidad}</small></span></label>`;
const leerNum = s => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : null; };
/** Pinta el panel de un elemento en «cont». ctx = { sel, alCambiar(qué) }: alCambiar se llama tras cada cambio
 * (qué = 'cambio' | 'borrado' | 'cerrar' | 'nuevo'); ctx.sel puede cambiar (al duplicar o borrar). */
function panelHTML(ctx, extra = '') {
  const s = ctx.sel, o = s && obj(s.k, s.id);
  if (!o) return '';
  let t = '', cuerpo = '', botones = '';
  const giros = '<button type="button" class="btn" data-giro="-15">↺ 15°</button><button type="button" class="btn" data-giro="90">⟳ 90°</button><button type="button" class="btn" data-giro="15">↻ 15°</button>';
  if (bloqueado && s.k === 'escalera') return '';
  const fija = bloqueado && (s.k === 'pared' || s.k === 'sala');   // casa bloqueada: de la pared solo se pueden añadir huecos
  if (s.k === 'pared') {
    t = fija ? '🧱 Pared · 🔒' : '🧱 Pared';
    cuerpo = fija ? '' : campoNum('largo', 'Largo', largo(o)) + campoNum('g', 'Grosor', o.g * 100, 'cm')
      + campoNum('alto', 'Alto', o.alto ?? casa.plantas[plantaIdx(o.p)]?.alto ?? 2.6);
    cuerpo += `<label class="campo"><span>Color${o.color ? '' : ' (el de cada habitación)'}</span><input data-c="color" type="color" value="${o.color || casa.colorInterior || PARED_POR_DEFECTO}"></label>`;
    botones = '<button type="button" class="btn" data-a="puerta">+ 🚪 Puerta</button><button type="button" class="btn" data-a="ventana">+ 🪟 Ventana</button>'
      + (o.color ? '<button type="button" class="btn" data-a="sin-color">↺ Color de cada habitación</button>' : '');
  } else if (s.k === 'hueco') {
    t = `${HUECOS[o.tipo].e} ${HUECOS[o.tipo].n}${o.tipo === 'puerta' ? ` · hoja ${num((o.an - 2 * marcoDe(o)) * 100)} cm` : ''}`;
    cuerpo = `<div class="segmentos">${Object.entries(HUECOS).map(([k, d]) => `<button type="button" class="${o.tipo === k ? 'on' : ''}" data-tipo="${k}">${d.e} ${d.c || d.n.split(' ')[0]}</button>`).join('')}</div>`
      + campoNum('an', 'Ancho con marcos', o.an) + campoNum('al', 'Alto', o.al) + (o.tipo === 'ventana' ? campoNum('base', 'Desde el suelo', o.base) : '')
      + (o.tipo === 'puerta' ? campoNum('marco', 'Cada marco', marcoDe(o) * 100, 'cm') : '')
      + (o.tipo === 'ventana' ? `<div class="campo ancho"><span>Tipo</span><div class="segmentos">${Object.entries(ESTILOS_V).map(([k, n]) => `<button type="button" class="${estiloDe(o) === k ? 'on' : ''}" data-estilo="${k}">${n}</button>`).join('')}</div></div>
        <div class="campo ancho"><span>Poyete</span><div class="segmentos">${Object.entries(POYETES).map(([k, n]) => `<button type="button" class="${poyeteDe(o) === k ? 'on' : ''}" data-poyete="${k}">${n}</button>`).join('')}</div></div>` : '');
    if (o.tipo === 'ventana' && (poyeteDe(o) === 'dentro' || poyeteDe(o) === 'fuera')) botones = '<button type="button" class="btn" data-a="poyete-lado">⇄ Poyete al otro lado</button>';
    if (o.tipo === 'puerta') botones = '<button type="button" class="btn" data-a="sentido">⇄ Cambiar sentido</button>';
  } else if (s.k === 'sala') {
    t = `⬛ ${esc(o.nombre)} · ${num(area(o.pts))} m²`;
    cuerpo = `<label class="campo ancho"><span>Nombre</span><input data-c="nombre" value="${esc(o.nombre)}" maxlength="40" autocomplete="off"></label>
      <label class="campo"><span>Color del suelo</span><input data-c="color" type="color" value="${o.color}"></label>`
      + (o.piscina ? '' : `<label class="campo"><span>${o.exterior ? 'Muros (este lado)' : 'Paredes'}</span><input data-c="colorParedes" type="color" value="${o.colorParedes || (o.exterior ? casa.fachada : casa.colorInterior) || PARED_POR_DEFECTO}"></label>`
        + (o.exterior ? '' : `<label class="campo"><span>Techo</span><input data-c="techo" type="color" value="${o.techo || '#ffffff'}"></label>`)
        + `<div class="campo ancho"><span>Suelo</span><div class="segmentos tres">${Object.entries(SUELOS).map(([k, n]) => `<button type="button" class="${sueloDe(o) === k ? 'on' : ''}" data-suelo="${k}">${n}</button>`).join('')}</div></div>`);
    botones = (o.colorParedes || o.techo ? '<button type="button" class="btn" data-a="colores-def">↺ Paredes y techo por defecto</button>' : '')
      + (fija ? '' : '<button type="button" class="btn" data-a="conparedes">🗑 Con sus paredes</button>');
  } else if (s.k === 'mueble') {
    const C = CATALOGO[o.tipo] || CATALOGO.bloque;
    t = `${C.e} ${C.n}`;
    cuerpo = campoNum('an', 'Ancho', o.an) + campoNum('fo', 'Fondo', o.fo) + campoNum('al', 'Alto', o.al)
      + `<label class="campo"><span>Color</span><input data-c="color" type="color" value="${o.color}"></label>`
      + (C.c2 ? `<label class="campo"><span>${C.n2}</span><input data-c="color2" type="color" value="${o.color2 || C.c2}"></label>` : '')
      + (C.modelos ? `<div class="campo ancho"><span>Modelo</span><div class="segmentos${Object.keys(C.modelos).length > 4 ? ' tres' : ''}">${Object.entries(C.modelos).map(([k, d]) => `<button type="button" class="${modeloDe(o) === k ? 'on' : ''}" data-modelo="${k}">${d.n}</button>`).join('')}</div></div>` : '');
    botones = (o.tipo === 'cama-canguro' ? `<button type="button" class="btn" data-a="canguro">${o.abierta ? '↩ Cerrar la cama de abajo' : '↔ Abrir la cama de abajo'}</button>`
      + (o.abierta ? '<button type="button" class="btn" data-a="canguro-girar">⟳ Girar la de abajo</button>' + (o.abajo ? '<button type="button" class="btn" data-a="canguro-lado">↤ Ponerla al lado</button>' : '') : '') : '')
      + giros + '<button type="button" class="btn" data-a="duplicar">⧉ Duplicar</button>';
  } else if (s.k === 'escalera') {
    const i = plantaIdx(o.p), arriba = casa.plantas[i + 1];
    t = `🪜 Escalera${arriba ? ` · sube a ${esc(arriba.nombre)}` : ''}`;
    cuerpo = `<div class="segmentos dos">${[['recta', '⬆ Recta'], ['u', '⮌ En U']].map(([k, n]) => `<button type="button" class="${(o.forma || 'recta') === k ? 'on' : ''}" data-forma="${k}">${n}</button>`).join('')}</div>`
      + campoNum('an', 'Ancho', o.an) + campoNum('fo', 'Largo', o.fo);
    botones = giros + (o.forma === 'u' ? '<button type="button" class="btn" data-a="giro-u">⇄ Girar al otro lado</button>' : '');
  }
  const kc = cuerpo.lastIndexOf('type="color"');
  if (kc >= 0) { const e = cuerpo.indexOf('</label>', kc) + 8; cuerpo = cuerpo.slice(0, e) + filaPaleta() + cuerpo.slice(e); }
  return `<div class="panel-cab"><b>${t}</b><button type="button" class="btn icono" data-a="cerrar" aria-label="Cerrar">✕</button></div>
    ${extra}<div class="campos">${cuerpo}</div>
    <div class="panel-btns">${botones}${fija ? '' : '<button type="button" class="btn peligro" data-a="borrar">🗑 Borrar</button>'}</div>`;
}
function enlazarPanel(cont, ctx) {
  const o = () => obj(ctx.sel?.k, ctx.sel?.id);
  const cambio = f => { const x = o(); if (!x) return; antes(); f(x); guardar(); ctx.alCambiar('cambio'); };
  for (const inp of $$('input[data-c]', cont)) {
    const c = inp.dataset.c;
    const aplicar = () => cambio(x => {
      if (c === 'nombre') { x.nombre = inp.value.trim() || x.nombre; return; }
      if (inp.type === 'color') { x[c] = inp.value; return; }
      const v = leerNum(inp.value);
      if (v == null || v <= 0) return;
      if (ctx.sel.k === 'pared') {
        if (c === 'g') x.g = Math.max(0.04, Math.min(0.6, v / 100));
        if (c === 'alto') { x.alto = Math.max(0.1, Math.min(8, v)); if (Math.abs(x.alto - (casa.plantas[plantaIdx(x.p)]?.alto ?? 0)) < 0.001) delete x.alto; }
        if (c === 'largo') {
          const L = largo(x), ux = (x.x2 - x.x1) / L, uy = (x.y2 - x.y1) / L;
          const refs = puntosEnPlanta(x.p, x.x2, x.y2), nx = rr(x.x1 + ux * Math.max(0.1, v)), ny = rr(x.y1 + uy * Math.max(0.1, v));
          for (const r of refs) { r.o[r.kx] = nx; r.o[r.ky] = ny; }
          for (const h of casa.huecos.filter(h => h.pared === x.id)) h.t = Math.min(h.t, Math.max(h.an / 2, largo(x) - h.an / 2));
        }
      } else if (ctx.sel.k === 'hueco') {
        const L = largo(paredDe(x));
        if (c === 'an') x.an = Math.min(v, L - 0.02);
        if (c === 'al') x.al = Math.min(v, 6);
        if (c === 'base') x.base = Math.min(v, 5);
        if (c === 'marco') x.marco = Math.max(0.01, Math.min(0.2, v / 100, (x.an - 0.3) / 2));
        x.t = Math.max(x.an / 2, Math.min(L - x.an / 2, x.t));
      } else x[c] = Math.min(v, 40);
    });
    if (inp.type === 'color') inp.oninput = aplicar; else inp.onchange = aplicar;
    inp.onkeydown = e => { if (e.key === 'Enter') inp.blur(); };
  }
  enlazarPaleta(cont);
  cont.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const x = o();
    if (b.dataset.giro) return cambio(y => { y.rot = ((y.rot + Number(b.dataset.giro)) % 360 + 360) % 360; });
    if (b.dataset.forma) return cambio(y => { y.forma = b.dataset.forma; if (y.forma === 'u') y.giro ||= -1; });
    if (b.dataset.modelo) return cambio(y => { y.modelo = b.dataset.modelo; });
    if (b.dataset.suelo) return cambio(y => { y.suelo = b.dataset.suelo; });
    if (b.dataset.estilo) return cambio(y => { y.estilo = b.dataset.estilo; });
    if (b.dataset.poyete) return cambio(y => { y.poyete = b.dataset.poyete; });
    if (b.dataset.tipo) return cambio(y => {
      const D = HUECOS[b.dataset.tipo];
      y.tipo = b.dataset.tipo; y.al = D.al; y.base = D.base;
    });
    const a = b.dataset.a;
    if (a === 'cerrar') { ctx.sel = null; return ctx.alCambiar('cerrar'); }
    if (!x) return;
    if (a === 'borrar') { antes(); borrar(ctx.sel.k, x.id); ctx.sel = null; guardar(); return ctx.alCambiar('borrado'); }
    if (a === 'conparedes') {
      antes();
      for (const w of paredesDeSala(x)) borrar('pared', w.id);
      borrar('sala', x.id); ctx.sel = null; guardar(); return ctx.alCambiar('borrado');
    }
    if (a === 'giro-u') return cambio(y => { y.giro = -(y.giro || -1); });
    if (a === 'sin-color') return cambio(y => { delete y.color; });
    if (a === 'colores-def') return cambio(y => { delete y.colorParedes; delete y.techo; });
    if (a === 'poyete-lado') return cambio(y => { y.poyInv = !y.poyInv; });
    if (a === 'sentido') return cambio(y => { if (!y.inv) y.inv = true; else { y.inv = false; y.lado = -y.lado; } });
    if (a === 'canguro') return cambio(y => { y.abierta = !y.abierta; });
    if (a === 'canguro-girar') return cambio(y => { const ab = abajoDe(y); y.abajo = { ...ab, r: ((ab.r || 0) + 90) % 360 }; });
    if (a === 'canguro-lado') return cambio(y => { delete y.abajo; });
    if (a === 'duplicar') {
      antes();
      const n = { ...x, id: uid(), x: rr(x.x + 0.3), y: rr(x.y + 0.3) };
      casa.muebles.push(n); ctx.sel = { k: 'mueble', id: n.id }; guardar(); return ctx.alCambiar('nuevo');
    }
    if (a === 'puerta' || a === 'ventana') {
      antes();
      const h = crearHueco(a, (x.x1 + x.x2) / 2, (x.y1 + x.y2) / 2, x);
      if (!h) { pasado.pop(); botonesHistoria(); return; }
      ctx.sel = { k: 'hueco', id: h.id }; guardar(); return ctx.alCambiar('nuevo');
    }
  };
}
function puntosEnPlanta(p, x, y) { const antes = plantaId; plantaId = p; const r = puntosEn(x, y); plantaId = antes; return r; }

/* Mis colores: los que guardas para usarlos en otras paredes, suelos o muebles (van a tu hoja con lo demás) */
const leerPaleta = () => { try { const v = JSON.parse(localStorage.getItem('arq.paleta')); return Array.isArray(v) ? v.filter(c => /^#[0-9a-f]{6}$/.test(c)) : []; } catch { return []; } };
function escribirPaleta(p) { try { localStorage.setItem('arq.paleta', JSON.stringify(p)); } catch { } window.cambioLocal?.(); }
let colorActivo = null;   // el campo de color al que van los colores guardados (el último que has tocado)
const muestrasHTML = () => leerPaleta().map(c => `<button type="button" class="muestra" data-muestra="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')
  + '<button type="button" class="btn muestra-mas" data-paleta>+ Guardar</button>';
const filaPaleta = () => `<div class="campo ancho paleta"><span>Mis colores</span><div class="muestras">${muestrasHTML()}</div></div>`;
function enlazarPaleta(cont) {
  const inps = $$('input[type=color]', cont), fila = $('.paleta', cont);
  if (!inps.length || !fila) return;
  const clave = i => i.dataset.c || i.id;
  const activo = () => inps.find(i => clave(i) === colorActivo) || inps[0];
  const pintar = () => {
    const a = activo(), v = a.value.toLowerCase();
    for (const i of inps) i.classList.toggle('activo', inps.length > 1 && i === a);
    for (const b of $$('[data-muestra]', fila)) b.classList.toggle('on', b.dataset.muestra === v);
    $('[data-paleta]', fila).textContent = leerPaleta().includes(v) ? '✕ Quitar' : '+ Guardar';
  };
  for (const i of inps) for (const ev of ['focus', 'click', 'input']) i.addEventListener(ev, () => { colorActivo = clave(i); pintar(); });
  fila.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    const a = activo();
    if (b.dataset.muestra) {
      a.value = b.dataset.muestra;
      for (const ev of ['input', 'change']) a.dispatchEvent(new Event(ev, { bubbles: true }));
      return;
    }
    const v = a.value.toLowerCase(), p = leerPaleta();
    escribirPaleta(p.includes(v) ? p.filter(c => c !== v) : [...p, v].slice(-30));
    $('.muestras', fila).innerHTML = muestrasHTML(); pintar();
  });
  pintar();
}
const ctxEditor = { get sel() { return sel; }, set sel(v) { sel = v; }, alCambiar: () => { pintarPanel(); dibujar(); } };
function pintarPanel() {
  const p = $('#panel'), html = panelHTML(ctxEditor);
  p.hidden = !html;
  // Si se está escribiendo en el panel, no se repinta (se perdería lo escrito)
  if (p.contains(document.activeElement) && document.activeElement.matches('input') && p.dataset.de === JSON.stringify(sel)) return;
  p.innerHTML = html; p.dataset.de = JSON.stringify(sel);
  enlazarPanel(p, ctxEditor);
}

/* ---------- Herramientas, plantas y menú ---------- */
const HERRAMIENTAS = [
  ['mover', '👆', 'Mover', ''],
  ['pared', '🧱', 'Pared', 'Arrastra para dibujar una pared'],
  ['habitacion', '⬛', 'Habitación', 'Arrastra para dibujar una habitación'],
  ['puerta', '🚪', 'Puerta', 'Toca una pared'],
  ['ventana', '🪟', 'Ventana', 'Toca una pared'],
  ['mueble', '🛋️', 'Mueble', ''],
  ['escalera', '🪜', 'Escalera', 'Toca donde empieza a subir'],
];
/* ---------- Bloquear la casa: solo se puede mirar (mover la vista y acercar) ---------- */
const esEstructura = k => k === 'pared' || k === 'sala' || k === 'escalera';
let bloqueado = (() => { try { return localStorage.getItem('arq.bloqueo') === '1'; } catch { return false; } })();
function pintarBloqueo() {
  const b = $('#bloqueo');
  b.textContent = bloqueado ? '🔒' : '🔓';
  b.classList.toggle('on', bloqueado);
  b.title = bloqueado ? 'Casa bloqueada: toca para desbloquear' : 'Bloquear la casa';
  document.body.classList.toggle('bloqueada', bloqueado);
}
$('#bloqueo').onclick = () => {
  bloqueado = !bloqueado;
  try { localStorage.setItem('arq.bloqueo', bloqueado ? '1' : '0'); } catch { }
  window.cambioLocal?.();
  if (bloqueado) { if (sel && esEstructura(sel.k)) sel = null; elegirHerramienta('mover'); pintarPanel(); }
  pintarBloqueo(); dibujar();
  toast(bloqueado ? '🔒 Paredes, suelos y escaleras bloqueados' : '🔓 Casa desbloqueada');
};
function elegirHerramienta(h) {
  if (bloqueado && (h === 'pared' || h === 'habitacion' || h === 'escalera')) return toast('🔒 Paredes, suelos y escaleras están bloqueados');
  if (h === 'mueble') return abrirCatalogo(tipo => {
    antes();
    const m = crearMueble(tipo, redondear(vista.x, 0.05), redondear(vista.y, 0.05));
    sel = { k: 'mueble', id: m.id }; guardar(); elegirHerramienta('mover'); pintarTodo();
  });
  herramienta = h;
  if (h !== 'mover' && sel) { sel = null; pintarPanel(); }
  $$('#herramientas button').forEach(b => b.classList.toggle('on', b.dataset.h === h));
  const pista = HERRAMIENTAS.find(x => x[0] === h)[3];
  $('#pista').hidden = !pista; $('#pista').textContent = pista;
  dibujar();
}
function pintarPlantas() {
  $('#plantas').innerHTML = casa.plantas.map(p => `<button type="button" class="chip ${p.id === plantaId ? 'on' : ''}" data-planta="${p.id}">${esc(p.nombre)}</button>`).join('')
    + '<button type="button" class="chip" data-planta="+" aria-label="Añadir planta">+</button>';
}
$('#plantas').onclick = e => {
  const b = e.target.closest('[data-planta]');
  if (!b) return;
  if (b.dataset.planta === '+') {
    antes();
    const p = { id: uid(), nombre: `Planta ${casa.plantas.length}`, alto: 2.6 };
    casa.plantas.push(p); plantaId = p.id; guardar(); toast(`${p.nombre}: calca encima de la de abajo`);
  } else plantaId = b.dataset.planta;
  sel = null; pintarTodo();
};
$('#herramientas').innerHTML = HERRAMIENTAS.map(([h, e, n]) => `<button type="button" data-h="${h}"><span aria-hidden="true">${e}</span>${n}</button>`).join('');
$('#herramientas').onclick = e => { const b = e.target.closest('[data-h]'); if (b) elegirHerramienta(b.dataset.h); };
$('#deshacer').onclick = () => viajar(pasado, futuro);
$('#rehacer').onclick = () => viajar(futuro, pasado);
$$('[data-zoom]').forEach(b => b.onclick = () => zoomEn(Number(b.dataset.zoom)));
$('#encuadrar').onclick = () => { encuadrar(); guardarVista(); };

function hoja(html, alPulsar) {
  cerrarHoja();
  const f = document.createElement('div');
  f.className = 'fondo';
  f.innerHTML = `<div class="hoja" role="dialog" aria-modal="true">${html}</div>`;
  f.onclick = e => { if (e.target === f || e.target.closest('[data-cerrar]')) return cerrarHoja(); alPulsar?.(e); };
  document.body.append(f);
  return f;
}
const cerrarHoja = () => $('.fondo')?.remove();
function abrirCatalogo(alElegir) {
  hoja(`<div class="hoja-cab"><h2>Añadir mueble</h2><button type="button" class="btn icono" data-cerrar aria-label="Cerrar">✕</button></div>
    <div class="catalogo">${Object.entries(CATALOGO).map(([k, c]) => `<button type="button" data-tipo="${k}"><span>${c.e}</span>${c.n}</button>`).join('')}</div>`, e => {
    const b = e.target.closest('[data-tipo]');
    if (b) { cerrarHoja(); alElegir(b.dataset.tipo); }
  });
}
/* ---------- Configuraciones guardadas (cada una con su nombre; en este móvil) ---------- */
const leerGuardados = () => { try { const g = JSON.parse(localStorage.getItem('arq.guardados')); return Array.isArray(g) ? g : []; } catch { return []; } };
function escribirGuardados(g) {
  try { localStorage.setItem('arq.guardados', JSON.stringify(g)); window.cambioLocal?.(); return true; } catch { toast('No queda sitio para guardar más'); return false; }
}
let actualId = (() => { try { return localStorage.getItem('arq.actual'); } catch { return null; } })();
function ponerActual(id) { actualId = id; try { if (id) localStorage.setItem('arq.actual', id); else localStorage.removeItem('arq.actual'); } catch { } window.cambioLocal?.(); }
const nombreActual = () => leerGuardados().find(x => x.id === actualId)?.nombre || null;
const fechaGuardado = iso => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function abrirGuardados() {
  const g = leerGuardados(), act = g.find(x => x.id === actualId);
  hoja(`<div class="hoja-cab"><h2>Mis configuraciones</h2><button type="button" class="btn icono" data-cerrar aria-label="Cerrar">✕</button></div>
    ${act ? `<button type="button" class="btn primario ancho" data-g="guardar">💾 Guardar cambios en «${esc(act.nombre)}»</button>` : ''}
    <form id="g-nueva" class="g-nueva" autocomplete="off"><input name="nombre" maxlength="40" placeholder="Nombre, p. ej. Salón con sofá nuevo" required>
      <button type="submit" class="btn ${act ? '' : 'primario'}">💾 Guardar como nueva</button></form>
    ${g.length ? `<div class="g-lista">${g.map(x => `<div class="g-fila ${x.id === actualId ? 'on' : ''}">
      <div class="g-txt"><b>${esc(x.nombre)}</b><small>${fechaGuardado(x.fecha)}${x.id === actualId ? ' · abierta' : ''}</small></div>
      <button type="button" class="btn" data-g="cargar" data-id="${x.id}">Cargar</button>
      <button type="button" class="btn icono" data-g="renombrar" data-id="${x.id}" aria-label="Cambiar el nombre">✎</button>
      <button type="button" class="btn icono peligro" data-g="borrar" data-id="${x.id}" aria-label="Borrar">🗑</button></div>`).join('')}</div>`
      : '<p class="vacio">Aún no has guardado ninguna.</p>'}`, e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    const lista = leerGuardados(), x = lista.find(y => y.id === b.dataset.id), a = b.dataset.g;
    if (a === 'guardar') {
      const y = lista.find(z => z.id === actualId);
      if (!y) return;
      y.casa = JSON.parse(JSON.stringify(casa)); y.fecha = new Date().toISOString();
      if (escribirGuardados(lista)) { toast(`Guardado en «${y.nombre}»`); abrirGuardados(); }
    } else if (a === 'cargar' && x) {
      if (!confirm(`¿Cargar «${x.nombre}»? Lo que tienes ahora se cambia (con ↶ lo recuperas).`)) return;
      antes();
      casa = JSON.parse(JSON.stringify(x.casa)); for (const k of Object.values(LISTA)) casa[k] ||= [];
      plantaId = casa.plantas[0].id; sel = null; ponerActual(x.id);
      guardar(); cerrarHoja(); pintarTodo(); encuadrar(); toast(`«${x.nombre}» cargada`);
    } else if (a === 'renombrar' && x) {
      const n = prompt('Nuevo nombre', x.nombre)?.trim();
      if (!n) return;
      x.nombre = n.slice(0, 40);
      if (escribirGuardados(lista)) abrirGuardados();
    } else if (a === 'borrar' && x) {
      if (!confirm(`¿Borrar «${x.nombre}»? No se puede deshacer.`)) return;
      if (escribirGuardados(lista.filter(y => y !== x))) { if (x.id === actualId) ponerActual(null); abrirGuardados(); }
    }
  });
  $('#g-nueva').onsubmit = ev => {
    ev.preventDefault();
    const nombre = ev.target.nombre.value.trim().slice(0, 40);
    if (!nombre) return;
    const lista = leerGuardados(), y = { id: uid(), nombre, fecha: new Date().toISOString(), casa: JSON.parse(JSON.stringify(casa)) };
    lista.unshift(y);
    if (escribirGuardados(lista)) { ponerActual(y.id); toast(`Guardada como «${nombre}»`); abrirGuardados(); }
  };
}

$('#menu').onclick = () => {
  const pl = casa.plantas[plantaIdx(plantaId)];
  const nom = nombreActual();
  hoja(`<div class="hoja-cab"><h2>Arquitecto</h2><button type="button" class="btn icono" data-cerrar aria-label="Cerrar">✕</button></div>
    <button type="button" class="btn ancho g-abrir" data-m="guardados"><span>📁 Mis configuraciones</span>${nom ? `<small>Abierta: ${esc(nom)}</small>` : ''}</button>
    <h3 class="sec">${esc(pl.nombre)}</h3>
    <div class="campos">
      <label class="campo ancho"><span>Nombre de la planta</span><input id="m-nombre" value="${esc(pl.nombre)}" maxlength="30"></label>
      ${campoNum('alto', 'Altura del techo', pl.alto).replace('data-c="alto"', 'id="m-alto"')}
    </div>
    ${casa.plantas.length > 1 ? '<button type="button" class="btn peligro ancho" data-m="borrar-planta">🗑 Borrar esta planta</button>' : ''}
    <h3 class="sec">Plano</h3>
    <div class="menu-btns">
      <button type="button" class="btn" data-m="exportar">⬇ Guardar copia</button>
      <label class="btn">⬆ Abrir copia<input type="file" id="m-importar" accept=".json,application/json" hidden></label>
      <button type="button" class="btn" data-m="micasa">🏡 Mi casa</button>
      <button type="button" class="btn" data-m="ejemplo">🏠 Casa de ejemplo</button>
      <button type="button" class="btn peligro" data-m="vacio">🗑 Empezar de cero</button>
    </div>
    <h3 class="sec">Colores de la casa</h3>
    <div class="campos">
      <label class="campo"><span>Paredes de dentro</span><input id="m-interior" type="color" value="${casa.colorInterior || PARED_POR_DEFECTO}"></label>
      <label class="campo"><span>Fachada</span><input id="m-fachada" type="color" value="${casa.fachada || PARED_POR_DEFECTO}"></label>
      ${filaPaleta()}
    </div>
    <p class="nota-menu">Cada habitación puede tener sus colores: tócala en el plano.</p>
    ${window.bloqueSync ? bloqueSync() : ''}`, e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const m = b.dataset.m;
    if (m === 'guardados') return abrirGuardados();
    if (m === 'borrar-planta') {
      if (!confirm(`¿Borrar «${pl.nombre}» con todo lo que tiene?`)) return;
      antes();
      const ids = new Set(casa.paredes.filter(w => w.p === pl.id).map(w => w.id));
      casa.huecos = casa.huecos.filter(h => !ids.has(h.pared));
      for (const k of ['paredes', 'salas', 'muebles', 'escaleras']) casa[k] = casa[k].filter(o => o.p !== pl.id);
      casa.plantas = casa.plantas.filter(p => p !== pl);
      plantaId = casa.plantas[0].id;
    } else if (m === 'exportar') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(casa, null, 1)], { type: 'application/json' }));
      a.download = 'mi-casa.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return;
    } else if (m === 'ejemplo' || m === 'vacio' || m === 'micasa') {
      if (!confirm(m === 'vacio' ? '¿Borrar todo el plano y empezar de cero?' : m === 'micasa' ? '¿Volver al plano de tu casa tal como venía?' : '¿Cambiar tu plano por la casa de ejemplo?')) return;
      antes();
      if (m === 'vacio') casa = casaVacia(); else if (m === 'micasa') casa = miCasa(); else ejemplo();
      ponerActual(null);
      plantaId = casa.plantas[0].id;
      setTimeout(encuadrar);
    }
    sel = null; guardar(); cerrarHoja(); pintarTodo();
  });
  window.enlazarSync?.();
  $('#m-interior').onchange = e => { antes(); casa.colorInterior = e.target.value; guardar(); };
  $('#m-fachada').onchange = e => { antes(); casa.fachada = e.target.value; guardar(); };
  enlazarPaleta($('#m-fachada').closest('.campos'));
  $('#m-nombre').onchange = e => { antes(); pl.nombre = e.target.value.trim() || pl.nombre; guardar(); pintarPlantas(); };
  $('#m-alto').onchange = e => { const v = leerNum(e.target.value); if (v && v >= 1.8 && v <= 8) { antes(); pl.alto = v; guardar(); } else toast('Entre 1,8 y 8 m'); };
  $('#m-importar').onchange = async e => {
    try {
      const c = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(c.plantas) || !c.plantas.length) throw 0;
      antes(); for (const k of Object.values(LISTA)) c[k] ||= [];
      casa = c; plantaId = casa.plantas[0].id; sel = null; ponerActual(null); guardar(); cerrarHoja(); pintarTodo(); encuadrar(); toast('Plano abierto');
    } catch { toast('Ese archivo no es un plano de Arquitecto'); }
  };
};

/* ---------- Teclado (PC) ---------- */
document.addEventListener('keydown', e => {
  if (!$('#juego')?.hidden && $('#juego')) return;
  if (e.target.matches('input, textarea')) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); viajar(e.shiftKey ? futuro : pasado, e.shiftKey ? pasado : futuro); }
  else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); viajar(futuro, pasado); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !(bloqueado && esEstructura(sel.k))) { antes(); borrar(sel.k, sel.id); sel = null; guardar(); pintarTodo(); }
  else if (e.key === 'Escape') { if (sel) { sel = null; pintarPanel(); dibujar(); } else elegirHerramienta('mover'); }
});

let toastT;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2400);
}
function pintarTodo() { pintarPlantas(); pintarPanel(); botonesHistoria(); dibujar(); }

/* ---------- Jugar en 3D ---------- */
$('#jugar').onclick = async () => {
  const b = $('#jugar');
  b.disabled = true; b.textContent = 'Cargando…';
  try {
    const m = await import('./tres.js');
    sel = null; pintarPanel();
    m.iniciar({ x: vista.x, y: vista.y, planta: plantaId });
  } catch (e) {
    console.error(e);
    toast('No se pudo cargar el 3D (¿sin conexión la primera vez?)');
  } finally { b.disabled = false; b.textContent = '▶ 3D'; }
};
/** Lo llama el 3D al salir: el plano se centra donde estabas */
function alSalir3D({ x, y, planta }) {
  plantaId = planta; vista.x = x; vista.y = y; sel = null;
  guardarVista(); pintarTodo();
  window.programarSync?.(500);
}
window.ARQ = {
  get casa() { return casa; }, abajoDe, piezasDe, sueloDe, estiloDe, poyeteDe, ladoDentro, bloqueado: () => bloqueado, esEstructura, marcoDe, xyCanguro, fracEscalera, rellanoDe, ladoPrimero, CATALOGO, HUECOS, base, plantaIdx, largo, paredDe, dentro, enRect, aLocal, deLocal, esquinas, proyectar,
  antes, guardar, panelHTML, deshacer: () => viajar(pasado, futuro), rehacer: () => viajar(futuro, pasado), hayHistoria: () => [pasado.length > 0, futuro.length > 0], enlazarPanel, abrirCatalogo, crearMueble, crearHueco, toast, alSalir3D, redondear, rr, TACTIL,
};

/* ---------- Arranque ---------- */
casa = cargar();
const nuevo = !casa;
if (nuevo) casa = window.MI_CASA ? miCasa() : ejemplo();
plantaId = casa.plantas[0].id;
// v6: tu casa con las medidas exactas de los planos. Si es tu casa (no la de ejemplo ni una vacía), se cambian
// paredes, puertas, ventanas, habitaciones y escaleras, y se quedan los muebles que hayas puesto.
// v16: el dormitorio de abajo a la derecha es un vestidor con la puerta a la terraza; la terraza es abierta
// (barandilla de 1 m) y el patio tiene un muro de 1,5 m alrededor. Solo eso: lo demás se queda como lo tengas.
function v16(c) {
  const sala = id => c.salas.find(s => s.id === id), pared = id => c.paredes.find(w => w.id === id);
  if (sala('s57')) sala('s57').nombre = 'Vestidor';
  const h42 = c.huecos.find(h => h.id === 'h42');
  if (h42 && h42.pared === 'w41') h42.t = 4.925;
  if (sala('s58')) sala('s58').exterior = true;
  const w26 = pared('w26');
  if (w26 && Math.abs(w26.x2 - 7.225) < 0.01) { w26.x2 = 5.895; c.paredes.push({ id: 'w26b', p: w26.p, x1: 5.895, y1: w26.y1, x2: 7.225, y2: w26.y2, g: w26.g, alto: 1 }); }
  for (const id of ['w43', 'w44']) if (pared(id)) pared(id).alto = 1;
  c.huecos = c.huecos.filter(h => h.id !== 'h45');
  const borde = sala('s24');
  if (borde && !c.paredes.some(w => w.id === 'muro1')) {
    const xs = borde.pts.map(p => p[0]), x0 = 6.045, x1 = Math.max(...xs), y0 = 0.075, y1 = 7.025, M = { p: 'p11', g: 0.2, alto: 1.5, color: '#e6c56e' };
    c.paredes.push({ id: 'muro1', ...M, x1: x0, y1: y0, x2: x1, y2: y0 }, { id: 'muro2', ...M, x1: x1, y1: y0, x2: x1, y2: y1 }, { id: 'muro3', ...M, x1: x1, y1: y1, x2: x0, y2: y1 });
  }
  c.medidas = 5;
}
if (casa.medidas === 4 && casa.plantas.some(p => p.id === 'p11')) { v16(casa); guardar(); }
if (casa.medidas === 3 && casa.plantas.some(p => p.id === 'p11')) {
  // v11: solo cambian las puertas de tu casa (lo demás se queda como lo tengas)
  for (const h of casa.huecos) {
    if (h.tipo !== 'puerta') continue;
    if (h.id === 'h16') { h.an = 0.98; h.marco = 0.04; } else { h.an = 0.78; h.marco = 0.08; }
    const w = paredDe(h);
    if (w) h.t = rr(Math.max(h.an / 2, Math.min(largo(w) - h.an / 2, h.t)));
  }
  casa.medidas = 4; v16(casa); guardar();
}
if (window.MI_CASA && (casa.medidas || 0) < 3 && (window.MI_CASA.medidas || 0) > (casa.medidas || 0) && casa.plantas.some(p => p.id === 'p11')) {
  const muebles = casa.muebles;
  casa = miCasa();
  casa.muebles = muebles.filter(m => casa.plantas.some(p => p.id === m.p));
  plantaId = casa.plantas[0].id;
  guardar();
}
leerColores();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { leerColores(); dibujar(); });
addEventListener('resize', ajustar);
new ResizeObserver(ajustar).observe(cv);
elegirHerramienta('mover');
pintarBloqueo();
pintarTodo();
ajustar();
if (nuevo) { encuadrar(); guardar(); }

if ('serviceWorker' in navigator && location.protocol !== 'file:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const avisar = () => {
      if (!reg.waiting || !navigator.serviceWorker.controller || $('#actualizar')) return;
      const d = document.createElement('div');
      d.id = 'actualizar';
      d.innerHTML = '<span>Hay una versión nueva</span><button class="btn primario" type="button">Actualizar</button>';
      $('button', d).onclick = () => { reg.waiting?.postMessage('actualizar'); };
      document.body.append(d);
    };
    avisar();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', avisar));
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
