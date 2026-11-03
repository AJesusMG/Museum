import { useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'

const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const nada = () => null // estos objetos no deben interceptar toques ni clics

/* ───────────────────────── EFECTO 1: rayos de luz ─────────────────────────
   Varios planos alargados e inclinados con un shader: el fragment shader dibuja franjas verticales
   que se desvanecen en los bordes y a lo largo, con una ondulación lenta (como luz entrando entre polvo).
   Se suman a la imagen (blending aditivo), así que solo funcionan sobre fondos con algo de oscuridad. */
export function Rayos({ cfg, visible, tiempo }) {
  const grupo = useMemo(() => {
    const defs = [ // [x, z, ancho, alto, inclinación extra, intensidad relativa]
      [-0.55, -0.45, 0.55, 3.3, 0.0, 1.0],
      [0.05, -0.35, 0.34, 3.1, 0.08, 0.8],
      [0.6, 0.34, 0.42, 2.9, -0.05, 0.45],
      [-0.25, 0.36, 0.22, 2.7, 0.1, 0.35],
    ]
    return defs.map(([x, z, w, h, inc, k], i) => {
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uSeed: { value: i * 1.7 }, uInt: { value: cfg.intensidad * k }, uColor: { value: new THREE.Vector3(...cfg.color) } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime, uSeed, uInt; uniform vec3 uColor; varying vec2 vUv;
          void main() {
            float side = smoothstep(0.0, 0.4, vUv.x) * smoothstep(1.0, 0.6, vUv.x);
            float len = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.5, 1.0, vUv.y)); // y=1 arriba
            float s = 0.62 + 0.38 * sin(vUv.x * 13.0 + sin(uTime * 0.2 + vUv.y * 3.0 + uSeed) * 2.0);
            s *= 0.75 + 0.25 * sin(vUv.x * 29.0 - uTime * 0.13 + uSeed);
            float pulse = 0.78 + 0.22 * sin(uTime * 0.35 + uSeed * 2.0);
            float a = side * len * s * pulse * uInt;
            gl_FragColor = vec4(uColor, a);
          }`,
      })
      // y=1 en uv es el borde superior del plano: el rayo "entra" por arriba y se apaga hacia abajo
      return { mat, x, z, w, h, inc }
    })
  }, [cfg])
  useFrame(() => { for (const g of grupo) g.mat.uniforms.uTime.value = tiempo.current })
  return (
    <group visible={visible} rotation={[0, 0, cfg.angulo]} position={[0, 0.95, 0]}>
      {grupo.map((g, i) => (
        <mesh key={i} position={[g.x * cfg.dir, 0.35, g.z]} rotation={[0, 0, g.inc]} raycast={nada} renderOrder={6}>
          <planeGeometry args={[g.w, g.h]} />
          <primitive object={g.mat} attach="material" />
        </mesh>
      ))}
    </group>
  )
}

/* ───────────────────── EFECTO 2: viñeta + grano de película ─────────────────────
   Un plano que cubre toda la pantalla (se dibuja en coordenadas de pantalla, no del mundo).
   Oscurece suavemente las esquinas y añade un grano fino animado: da textura de óleo/película. */
export function Ambiente({ tema, visible, tiempo }) {
  const mat = useMemo(() => {
    const a = tema.ambiente
    return new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { uTime: { value: 0 }, uVig: { value: a.vineta }, uGrain: { value: a.grano }, uTint: { value: new THREE.Vector3(...a.tinte) } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uVig, uGrain; uniform vec3 uTint;
        varying vec2 vUv;
        float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        void main() {
          float r = distance(vUv * vec2(1.0, 0.9), vec2(0.5, 0.42));
          float av = smoothstep(0.3, 0.85, r) * uVig;
          float n = hash(gl_FragCoord.xy + floor(uTime * 20.0) * 37.17) - 0.5;
          float ag = abs(n) * 2.0 * uGrain;
          vec3 gc = vec3(n > 0.0 ? 1.0 : 0.0);
          float a = av + ag - av * ag;
          vec3 rgb = (uTint * av * (1.0 - ag) + gc * ag) / max(a, 1e-4);
          gl_FragColor = vec4(rgb, a);
        }`,
    })
  }, [tema])
  useFrame(() => { mat.uniforms.uTime.value = tiempo.current })
  return (
    <mesh frustumCulled={false} renderOrder={999} visible={visible} raycast={nada}>
      <planeGeometry args={[2, 2]} />
      <primitive object={mat} attach="material" />
    </mesh>
  )
}

/* ───────────────────── SHADER DE LUZ (iluminación de pantalla) ─────────────────────
   Dos planos que cubren la pantalla. Se dibujan DESPUÉS de la escena y, por tanto, la "iluminan"
   por encima, igual que un gradado de luz:
     · capa MULTIPLICADORA: oscurece/tiñe la imagen según una máscara de luz (un foco circular y/o
       una luz que entra por un lado). Aquí nace la noche (foco frío, el resto oscuro) y el
       atardecer (lado cálido, lado frío).
     · capa ADITIVA: suma un resplandor (el sol rasante, el halo del foco).
   Los valores se interpolan suavemente al cambiar de iluminación. */
const mezcla = (a, b, k) => a + (b - a) * k
export function LuzPantalla({ cfg }) {
  const { size } = useThree()
  const { mul, add, act } = useMemo(() => {
    const comun = { transparent: true, depthTest: false, depthWrite: false }
    const vs = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
    const mul = new THREE.ShaderMaterial({
      ...comun, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor,
      uniforms: { uAmb: { value: new THREE.Vector3() }, uLit: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) }, uDirMix: { value: 0 } },
      vertexShader: vs,
      fragmentShader: /* glsl */ `
        uniform vec3 uAmb, uLit; uniform vec2 uC, uR, uDir; uniform float uDirMix; varying vec2 vUv;
        void main() {
          float rad = 1.0 - smoothstep(0.3, 1.0, length((vUv - uC) / uR));            // foco circular
          float side = smoothstep(-0.45, 0.45, dot(vUv - 0.5, normalize(uDir)));        // luz que entra por un lado
          float mask = mix(rad, side, uDirMix);
          gl_FragColor = vec4(mix(uAmb, uLit, mask), 1.0);                              // multiplica la imagen
        }`,
    })
    const add = new THREE.ShaderMaterial({
      ...comun, blending: THREE.AdditiveBlending,
      uniforms: { uGC: { value: new THREE.Vector3() }, uGP: { value: new THREE.Vector2() }, uGR: { value: 0.6 }, uGI: { value: 0 }, uAsp: { value: 1 } },
      vertexShader: vs,
      fragmentShader: /* glsl */ `
        uniform vec3 uGC; uniform vec2 uGP; uniform float uGR, uGI, uAsp; varying vec2 vUv;
        void main() {
          vec2 d = (vUv - uGP) * vec2(uAsp, 1.0);
          float gq = length(d) / uGR;
          float g = exp(-(gq * gq) * 1.6);
          gl_FragColor = vec4(uGC * g * uGI, 1.0);                                      // suma resplandor
        }`,
    })
    const act = { amb: [1, 1, 1], lit: [1, 1, 1], c: [0.5, 0.5], r: [0.6, 0.6], dir: [1, 0], dm: 0, gc: [0, 0, 0], gp: [0.5, 0.5], gr: 0.6, gi: 0, listo: false }
    return { mul, add, act }
  }, [])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 3.5)
    const asp = size.width / size.height
    const t = { amb: cfg.amb, lit: cfg.lit, c: cfg.centro, r: [Math.min(cfg.radio[0] / asp, 0.62), cfg.radio[1]], dir: cfg.dir, dm: cfg.dirMix, gc: cfg.glow.color, gp: cfg.glow.pos, gr: cfg.glow.radio, gi: cfg.glow.int }
    const kk = act.listo ? k : 1; act.listo = true
    for (const key of ['amb', 'lit', 'c', 'r', 'dir', 'gc', 'gp']) act[key] = act[key].map((v, i) => mezcla(v, t[key][i], kk))
    act.dm = mezcla(act.dm, t.dm, kk); act.gr = mezcla(act.gr, t.gr, kk); act.gi = mezcla(act.gi, t.gi, kk)
    const m = mul.uniforms, a = add.uniforms
    m.uAmb.value.set(...act.amb); m.uLit.value.set(...act.lit); m.uC.value.set(...act.c); m.uR.value.set(...act.r); m.uDir.value.set(...act.dir); m.uDirMix.value = act.dm
    a.uGC.value.set(...act.gc); a.uGP.value.set(...act.gp); a.uGR.value = act.gr; a.uGI.value = act.gi; a.uAsp.value = asp
  })

  return (
    <>
      <mesh frustumCulled={false} renderOrder={990} raycast={nada}><planeGeometry args={[2, 2]} /><primitive object={add} attach="material" /></mesh>
      <mesh frustumCulled={false} renderOrder={991} raycast={nada}><planeGeometry args={[2, 2]} /><primitive object={mul} attach="material" /></mesh>
    </>
  )
}
