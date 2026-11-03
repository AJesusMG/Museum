import * as THREE from 'three'

const RAMPA_GLSL = /* glsl */ `
uniform vec3 uRampC[4];
uniform float uRampS[4];
vec3 ramp4(float x){
  vec3 c = uRampC[0];
  for (int i = 1; i < 4; i++) {
    float t = clamp((x - uRampS[i-1]) / (uRampS[i] - uRampS[i-1]), 0.0, 1.0);
    c = mix(c, uRampC[i], t);
  }
  return c;
}`

const uRampa = (stops) => ({
  uRampC: { value: stops.map(([, c]) => new THREE.Color().setRGB(...c)) },
  uRampS: { value: stops.map(([s]) => s) },
})

// Base: textura de pincel real + remapeo de tono a la paleta de la escena + relieve de pincel (bump)
export function crearBase(brush, tema) {
  const m = new THREE.MeshPhysicalMaterial({
    map: brush, bumpMap: brush, bumpScale: 1.6,
    roughness: 0.52, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.3,
    envMapIntensity: tema.envIntensidad,
  })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uRampa(tema.paletaBase), { uMix: { value: tema.mezclaPaleta } })
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uMix;\n${RAMPA_GLSL}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float Lb = smoothstep(0.02, 0.55, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
        diffuseColor.rgb = mix(diffuseColor.rgb, ramp4(Lb), uMix);`)
  }
  return m
}

// Vidrio: transmisión real + iridiscencia + tinte pintado + disolución por pinceladas (uReveal 0→1)
export function crearVidrio(brush, tema) {
  const m = new THREE.MeshPhysicalMaterial({
    transmission: 1, thickness: 0.03, ior: 1.5, roughness: 0.0, clearcoat: 0, color: '#ffffff',
    attenuationColor: new THREE.Color().setRGB(0.55, 0.35, 0.95), attenuationDistance: 3.5,
    iridescence: 0.55, iridescenceIOR: 1.3, iridescenceThicknessRange: [120, 460],
    specularIntensity: 1, envMapIntensity: tema.envVidrio, side: THREE.DoubleSide, depthWrite: false,
  })
  const uniforms = { uBrush: { value: brush }, uReveal: { value: 0 }, uSweep: { value: 0 } }
  m.userData.uniforms = uniforms
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, uRampa(tema.rampaVidrio))
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vOP; varying vec3 vON;
        uniform sampler2D uBrush; uniform float uReveal; uniform float uSweep;
        ${RAMPA_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vON);
        vec2 buv = (an.y > an.x && an.y > an.z) ? vOP.xz : ((an.x > an.z) ? vOP.zy : vOP.xy);
        buv = buv * 1.25 + 0.5;
        float bl = smoothstep(0.05, 0.85, dot(texture2D(uBrush, buv).rgb, vec3(0.299, 0.587, 0.114)));
        diffuseColor.rgb = mix(vec3(1.0), ramp4(bl), 0.035 * (1.0 - uReveal));
        float dis = uReveal * 1.25 - 0.12;
        if (bl < dis) discard;
        float edge = (1.0 - smoothstep(0.0, 0.09, bl - dis)) * smoothstep(0.0, 0.05, uReveal) * (1.0 - smoothstep(0.88, 1.0, uReveal));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.75, 0.5, 1.0) * edge * 1.6;
        float vis = 1.0 - smoothstep(0.0, 0.5, uReveal);
        // fresnel: el cristal refleja más en ángulos rasantes
        float fr = pow(clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 4.5);
        totalEmissiveRadiance += vec3(0.62, 0.55, 0.95) * fr * 0.12 * vis;
        // aristas biseladas: el grosor del vidrio se ve como un borde claro
        vec3 hs = vec3(0.4, 0.425, 0.4);
        vec3 ap = abs(vOP);
        vec3 ne = smoothstep(hs - vec3(0.014), hs, ap);
        float arista = max(ne.x * ne.y, max(ne.y * ne.z, ne.x * ne.z));
        float borde = max(ne.x, max(ne.y, ne.z)) * 0.18;
        totalEmissiveRadiance += mix(vec3(0.55, 0.9, 0.85), vec3(0.85, 0.7, 1.0), 0.5 + 0.5 * sin(vOP.y * 9.0 + vOP.x * 5.0)) * (arista * 0.9 + borde * 0.3) * vis;
        // destello diagonal que barre el cristal
        float sw = vOP.x * 0.8 + vOP.y * 0.55 - uSweep;
        float s1 = sw / 0.07, s2 = (sw - 0.2) / 0.025;
        float streak = exp(-(s1 * s1)) * 0.9 + exp(-(s2 * s2)) * 0.6;
        totalEmissiveRadiance += vec3(0.95, 0.92, 1.0) * streak * (0.25 + 0.75 * fr) * 0.4 * vis;`)
  }
  return m
}

export function texturaBrillo(color = '#6a7cff') {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  r.addColorStop(0, color); r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r; g.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/* ───────── EFECTO 3: pintura "viva" ─────────
   Modifica el shader estándar del lienzo: (1) ondula un poco las coordenadas de la textura
   (como óleo húmedo / agua; más fuerte mientras el cuadro vuela hacia ti), (2) pasa una franja de
   luz de vez en cuando, (3) un brillo propio (uGlow) sin necesidad de segundo mapa. */
export function crearLienzo(pintura) {
  const m = new THREE.MeshStandardMaterial({ map: pintura, roughness: 0.6 })
  const u = { uTime: { value: 0 }, uAmp: { value: 0 }, uSweep: { value: -1 }, uFx: { value: 1 }, uGlow: { value: 0.2 } }
  m.userData.uniforms = u
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime, uAmp, uSweep, uFx, uGlow;`)
      .replace('#include <map_fragment>', `
        vec2 uvp = vMapUv + uFx * uAmp * vec2(
          sin(vMapUv.y * 18.0 + uTime * 0.9) + 0.6 * sin(vMapUv.y * 41.0 - uTime * 1.3),
          cos(vMapUv.x * 16.0 + uTime * 0.7) + 0.6 * sin(vMapUv.x * 37.0 + uTime * 1.1));
        vec4 sampledDiffuseColor = texture2D(map, uvp);
        diffuseColor *= sampledDiffuseColor;
        float shb = vMapUv.x * 0.7 + vMapUv.y * 0.5 - uSweep;
        diffuseColor.rgb += uFx * vec3(1.0, 0.93, 0.85) * exp(-((shb / 0.09) * (shb / 0.09))) * 0.12;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uGlow;`)
  }
  return m
}