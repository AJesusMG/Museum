import * as THREE from 'three'
import escena from './data/escena.json'

export const URL_BASE = import.meta.env.BASE_URL

// ───────────── Texto de la cartela (edítalo a tu gusto) ─────────────
export const OBRA = {
  titulo: 'With Love',
}

// Colores lineales (los mismos valores que en Blender)
export const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b)

// ───────────── Medidas (metros), tomadas de tus escenas de Blender ─────────────
export const MED = {
  alturaBase: 0.6,
  zocalo: { lado: 0.66, alto: 0.03 },
  cuerpo: { lado: 0.52 },
  tapa: { lado: 0.88, alto: 0.03 },
  bisel: 0.005,
  vitrina: { lado: 0.8, alto: 0.85, bisel: 0.004 },
}

const marco = escena.partes?.marco
export const MARCO = {
  ancho: marco ? marco.max[0] - marco.min[0] : 0.54,
  alto: marco ? marco.max[1] - marco.min[1] : 0.667,
}

const l = escena.lienzo
const altoLienzo = l?.alto ?? 0.6
export const LIENZO = {
  alto: altoLienzo,
  ancho: altoLienzo * (l?.relacion ?? 1080 / 1379),
  centro: l?.centro ?? [0, 0.94771, 0.02031],
  inclinacion: THREE.MathUtils.degToRad(l?.inclinacion_grados ?? 8),
}

export const REPISA = { ancho: MARCO.ancho, alto: 0.015, fondo: 0.07, z: 0.06 }
export const PETALOS = escena.petalos ?? []

// Centro de giro del paralaje y tamaño aproximado del conjunto
export const CENTRO_Y = 0.72
export const OBJ = { ancho: 0.95, alto: 1.5 }

// ───────────── Paletas (valores lineales de Blender) ─────────────
const PALETA_GALERIA = [
  [0.0, [0.015, 0.09, 0.08]],
  [0.4, [0.04, 0.22, 0.14]],
  [0.75, [0.2, 0.1, 0.34]],
  [1.0, [0.6, 0.52, 0.35]],
]
const PALETA_ATARDECER = [
  [0.0, [0.06, 0.1, 0.22]],
  [0.4, [0.18, 0.24, 0.5]],
  [0.75, [0.5, 0.32, 0.65]],
  [1.0, [0.9, 0.62, 0.5]],
]
const RAMPA_VIDRIO = [
  [0.0, [0.55, 0.4, 0.95]],
  [0.35, [0.35, 0.15, 0.85]],
  [0.7, [0.75, 0.3, 0.9]],
  [1.0, [0.2, 0.55, 0.75]],
]

export const LILA = { a: [0.45, 0.25, 0.65], b: [0.88, 0.76, 0.96], blanco: [0.93, 0.84, 0.97], centro: [0.18, 0.04, 0.34] }

// ───────────── Dispositivo (encuadre) ─────────────
export const DISPOSITIVOS = {
  movil: {
    id: 'movil',
    camara: { fov: 30, elevacion: 6, mirarY: 0.66 },
    parallax: { yaw: 0.15, pitch: 0.08 },
    llenoAncho: 0.9, llenoAlto: 0.78,
    dpr: [1, 1.75],
    pista: 'Tap to open',
  },
  escritorio: {
    id: 'escritorio',
    camara: { fov: 28, elevacion: 6, mirarY: 0.68 },
    parallax: { yaw: 0.16, pitch: 0.09 },
    llenoAncho: 0.5, llenoAlto: 0.84,
    dpr: [1, 2],
    pista: 'Click to open',
  },
}

// ───────────── Iluminaciones ─────────────
// Cada una define TODO lo que cambia con la luz: fondo, entorno reflejado, luces, paleta, sombras, rayos…
export const LUCES = {
  // Estudio blanco, limpio
  day: {
    id: 'day', etiqueta: 'Day', tono: 'neutral', acento: '#a98be0',
    colorUI: '#2a2733',
    pantalla: { amb: [1, 1, 1], lit: [1, 1, 1], centro: [0.5, 0.5], radio: [0.6, 0.6], dir: [1, 0], dirMix: 0,
      glow: { color: [1, 1, 1], pos: [0.5, 0.5], radio: 0.6, int: 0 } },
    paletaBase: PALETA_ATARDECER, mezclaPaleta: 0.4,
    exposicion: 1.0, envFondo: '#e2e2ec', envIntensidad: 1.0, envVidrio: 0.8,
    formas: [
      { color: '#ffffff', intensidad: 3.4, pos: [0, 6, 0], escala: [7, 7] },
      { color: '#fff8f0', intensidad: 4.5, pos: [-5, 2.0, 1.5], escala: [1.0, 5.5] },
      { color: '#eef4ff', intensidad: 3.5, pos: [5, 1.5, -1], escala: [1.0, 5.5] },
      { color: '#ffffff', intensidad: 1.8, pos: [1.5, 1.8, 6], escala: [6, 3] },
      { color: '#ffffff', intensidad: 8, pos: [2.0, 1.4, 5.5], escala: [0.4, 3.6] },
      { color: '#ffffff', intensidad: 6, pos: [-2.6, 1.2, 5.0], escala: [0.25, 3.2] },
      { color: '#ffffff', intensidad: 2.2, pos: [0, 2.5, -6], escala: [8, 2] },
      { color: '#ffffff', intensidad: 0.9, pos: [0, -3, 0], escala: [8, 8] },
    ],
    luzClave: { color: '#ffffff', intensidad: 10, pos: [-1.2, 2.4, 2.0] },
    foco: { color: '#fff4e6', intensidad: 6 },
    interior: { color: '#cdb5ff', intensidad: 0.5 },
    lateral: null,
    sombra: { color: '#2b2438', opacidad: 0.45, escala: 4.5 },
    brillo: null,
    ambiente: { vineta: 0.08, grano: 0.05, tinte: [0.62, 0.58, 0.72] },
    rayos: null,
  },
  // Atardecer: sol bajo naranja, contraluz magenta, cielo añil
  sunset: {
    id: 'sunset', etiqueta: 'Sunset', tono: 'neutral', acento: '#ff8a5a',
    colorUI: '#2a1238',
    pantalla: { amb: [0.5, 0.42, 0.74], lit: [1.0, 0.8, 0.58], centro: [0.5, 0.5], radio: [0.6, 0.6], dir: [-1, -0.25], dirMix: 0.9,
      glow: { color: [1.0, 0.5, 0.2], pos: [0.0, 0.4], radio: 0.8, int: 0.5 } },
    paletaBase: PALETA_ATARDECER, mezclaPaleta: 0.55,
    exposicion: 1.0, envFondo: '#2a1d4a', envIntensidad: 1.0, envVidrio: 0.9,
    formas: [
      { color: '#ff7a2a', intensidad: 10, pos: [-5.2, 0.8, -3.0], escala: [3, 5] }, // el sol, bajo y atrás
      { color: '#e050a0', intensidad: 5, pos: [4.2, 1.5, -3.2], escala: [1.6, 4.6] },
      { color: '#6a5ae0', intensidad: 3, pos: [0, 4.2, -1.0], escala: [6, 3] },
      { color: '#ffd2a8', intensidad: 6, pos: [-2.4, 1.6, 6.0], escala: [1.0, 5.2] },
      { color: '#ffffff', intensidad: 6, pos: [2.0, 1.4, 5.5], escala: [0.4, 3.4] },
      { color: '#ff9a5a', intensidad: 2.5, pos: [0, -3, 2], escala: [8, 4] },
    ],
    luzClave: { color: '#ffa860', intensidad: 18, pos: [-1.6, 1.0, 1.8] },
    foco: { color: '#ffc488', intensidad: 8 },
    interior: { color: '#ffb27a', intensidad: 0.9 },
    lateral: { color: '#ff5f9a', intensidad: 1.2, pos: [0.9, 0.5, 0.3] },
    sombra: { color: '#3a1a3a', opacidad: 0.55, escala: 4.5 },
    brillo: { color: '#ff8040', opacidad: 0.4 },
    ambiente: { vineta: 0.12, grano: 0.045, tinte: [0.1, 0.03, 0.14] },
    rayos: { color: [1.0, 0.62, 0.34], intensidad: 0.32, angulo: 0.5, dir: 1 },
  },
  // Noche: galería oscura con contraluces turquesa y violeta, luz de luna
  night: {
    id: 'night', etiqueta: 'Night', tono: 'neutral', acento: '#9fd0ff',
    colorUI: '#e9eeff',
    pantalla: { amb: [0.07, 0.09, 0.2], lit: [0.84, 0.91, 1.0], centro: [0.5, 0.52], radio: [0.55, 0.52], dir: [1, 0], dirMix: 0,
      glow: { color: [0.35, 0.45, 0.9], pos: [0.5, 0.6], radio: 0.5, int: 0.18 } },
    paletaBase: PALETA_GALERIA, mezclaPaleta: 0.55,
    exposicion: 1.0, envFondo: '#06080f', envIntensidad: 1.0, envVidrio: 0.8,
    formas: [
      { color: '#5be0ee', intensidad: 5.5, pos: [-4.4, 1.2, -2.0], escala: [1.6, 4.6] },
      { color: '#ce7ffa', intensidad: 6.5, pos: [3.8, 1.0, -3.6], escala: [1.6, 4.6] },
      { color: '#8af2a0', intensidad: 4.5, pos: [0.6, 3.2, -3.6], escala: [3, 3] },
      { color: '#ebe3ff', intensidad: 6, pos: [-2.4, 1.6, 6.0], escala: [1.1, 5.2] },
      { color: '#8af2a0', intensidad: 3, pos: [-3.0, -0.6, 3.0], escala: [3, 1.6] },
      { color: '#b5a1fa', intensidad: 2.5, pos: [0, 4.0, -1.0], escala: [5, 3] },
      { color: '#fff6e9', intensidad: 4, pos: [-1.8, 3.0, 3.2], escala: [2.2, 2.2] },
      { color: '#ffffff', intensidad: 9, pos: [2.0, 1.4, 5.5], escala: [0.45, 3.6] },
    ],
    luzClave: { color: '#ffe6c8', intensidad: 14, pos: [-1.0, 2.2, 1.8] },
    foco: { color: '#ffe2c0', intensidad: 9 },
    interior: { color: '#cdb5ff', intensidad: 0.9 },
    lateral: { color: '#7fe9d6', intensidad: 1.2, pos: [0.9, 0.35, 0.3] },
    sombra: { color: '#000000', opacidad: 0.75, escala: 4.5 },
    brillo: { color: '#6a7cff', opacidad: 0.35 },
    ambiente: { vineta: 0.15, grano: 0.045, tinte: [0.02, 0.01, 0.06] },
    rayos: { color: [0.55, 0.68, 1.0], intensidad: 0.28, angulo: -0.5, dir: -1 },
  },
}
export const ORDEN_LUCES = ['day', 'sunset', 'night']

// Fondo único (una "pared" gris lila muy clara): lo que cambia entre iluminaciones es cómo la ilumina la luz
export const FONDO = {
  css: 'radial-gradient(100% 85% at 50% 40%, #f4f3f8 0%, #e9e7f0 55%, #d9d6e4 100%)',
  gl: { cx: 0.5, cy: 0.4, rx: 1.0, ry: 0.85, stops: [[0, '#f4f3f8'], [0.55, '#e9e7f0'], [1, '#d9d6e4']] },
}
export const RAMPA = RAMPA_VIDRIO
export function elegirDispositivo() {
  const q = new URLSearchParams(window.location.search).get('tema')
  if (q === 'movil' || q === 'escritorio') return DISPOSITIVOS[q]
  const tactil = window.matchMedia('(pointer: coarse)').matches
  return tactil || window.innerWidth < 760 ? DISPOSITIVOS.movil : DISPOSITIVOS.escritorio
}
export function luzInicial(dispositivo) {
  try {
    const q = new URLSearchParams(window.location.search).get('luz')
    if (LUCES[q]) return q
    const g = localStorage.getItem('vitrina-luz')
    if (LUCES[g]) return g
  } catch {}
  return 'day'
}
// Une encuadre + iluminación en un solo objeto "tema" (lo que usan los componentes)
export function construirTema(dispositivo, luz) {
  return { ...dispositivo, fondo: FONDO.css, fondoGL: FONDO.gl, ...LUCES[luz], luz, rampaVidrio: RAMPA_VIDRIO, mood: luz }
}