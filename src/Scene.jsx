import { useRef, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useTexture, Environment, Lightformer, ContactShadows } from '@react-three/drei'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { URL_BASE, MED, MARCO, LIENZO, REPISA, PETALOS, OBJ, LILA } from './config.js'
import { crearBase, crearVidrio, crearLienzo, texturaBrillo } from './materials.js'
import { Rayos, Ambiente, LuzPantalla } from './Efectos.jsx'
import escena from './data/escena.json'

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _o = new THREE.Object3D()
const _col = new THREE.Color(), _a = new THREE.Color().setRGB(...LILA.a), _b = new THREE.Color().setRGB(...LILA.b), _w = new THREE.Color().setRGB(...LILA.blanco)

// ───────────── Pétalos ─────────────
// Tres comportamientos: 'cae' (viento afuera, se frenan cerca de la vitrina), 'flota' (suspendidos dentro/sobre el cristal), 'fija' (suelo/tapa; solo reaccionan a la ráfaga)
const CAJAS = [[0.44, 0, 0.6, 0.44], [0.4, 0.6, 1.45, 0.4]] // [semi-x, y0, y1, semi-z]: base y cristal
function empujar(p, m = 0.015) {
  for (const [hx, y0, y1, hz] of CAJAS) {
    const dx = hx + m - Math.abs(p.x), dz = hz + m - Math.abs(p.z), dy1 = y1 + m - p.y, dy0 = p.y - (y0 - m)
    if (dx > 0 && dz > 0 && dy1 > 0 && dy0 > 0) {
      const mn = Math.min(dx, dz, dy1)
      if (mn === dy1) p.y = y1 + m
      else if (mn === dx) p.x = (p.x < 0 ? -1 : 1) * (hx + m)
      else p.z = (p.z < 0 ? -1 : 1) * (hz + m)
    }
  }
}
// 0.12 pegado a la vitrina (casi suspendido) → 1 lejos (viento normal)
function libertad(p) {
  const dx = Math.max(Math.abs(p.x) - 0.44, 0), dz = Math.max(Math.abs(p.z) - 0.44, 0), dy = Math.max(p.y - 1.45, 0)
  return 0.12 + 0.88 * ss(0, 0.7, Math.hypot(dx, dy, dz))
}
const _d = new THREE.Quaternion(), _ey = new THREE.Vector3(0, 1, 0)

function Petalos({ gltf, burst, tiempo, gust, vista, input, pool }) {
  const refs = useRef({})
  const prevG = useRef(0)
  const { grupos, todos } = useMemo(() => {
    const por = {}, todos = []
    let nCae = 0
    PETALOS.forEach((p) => {
      if (!gltf.nodes[p.tipo]?.geometry) return
      let kind = p.grupo === 'vuelo' ? 'cae' : p.grupo === 'dentro' || p.grupo === 'vidrio' ? 'flota' : 'fija'
      if (kind === 'cae' && nCae++ >= pool) return // solo unos cuantos caen a la vez; el resto de "vuelo" se descarta
      const i = todos.length
      const it = {
        i, kind, p, q: new THREE.Quaternion(...p.quat),
        pos: new THREE.Vector3(...p.pos), qs: new THREE.Quaternion(...p.quat), qflat: new THREE.Quaternion(),
        eje: new THREE.Vector3(rnd(i) - 0.5, rnd(i + 9) - 0.5, rnd(i + 3) - 0.5).normalize(),
        r: rnd(i + 5), ph: rnd(i + 13) * 6.28, w: 0.4 + rnd(i + 17) * 1.0,
        caida: 0.05 + rnd(i + 19) * 0.07, vida: 45, edad: 0, nolanda: 0,
        estado: 'espera', t: (nCae - 1) * 2.4 + 0.3, ts: 0,
        dir: new THREE.Vector3(p.pos[0], p.pos[1] - 0.95 + 0.25, p.pos[2] + 0.5).normalize(),
        escala: p.escala,
      }
      todos.push(it)
      ;(por[p.tipo] ||= { geo: gltf.nodes[p.tipo].geometry, items: [] }).items.push(it)
    })
    return { grupos: por, todos }
  }, [gltf, pool])

  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.55, side: THREE.DoubleSide,
    sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color().setRGB(0.9, 0.75, 1), clearcoat: 0.15,
  }), [])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = tiempo.current, b = burst.current, g = gust.current
    const inp = input.current, { hx, d, th, my } = vista.current
    const mov = Math.hypot(inp.x, inp.y)
    const arriba = (z) => my + 0.5 * th * (d - z) + 0.1 // justo sobre el borde superior visible
    const lanzar = (it, y) => {
      it.estado = 'cae'; it.edad = 0; it.nolanda = 0; it.vida = 45
      const z = -1.1 + Math.random() * 2.4
      it.pos.set((Math.random() * 2 - 1) * hx, y ?? arriba(z), z)
    }
    // al abrir/cerrar: tanda extra de caída y algunos del suelo se levantan con la ráfaga
    if (g > prevG.current + 0.5) {
      for (const it of todos) {
        if (it.kind !== 'cae') continue
        if (it.estado === 'espera' && Math.random() < 0.6) it.t = Math.min(it.t, Math.random() * 2.5)
        else if (it.estado === 'posado' && Math.random() < 0.5) { it.estado = 'cae'; it.edad = 1; it.nolanda = 1.5; it.pos.y += 0.02 }
      }
    }
    prevG.current = g

    for (const it of todos) {
      const { pos, p } = it
      let esc = it.escala
      if (it.kind === 'fija') {
        pos.set(p.pos[0], p.pos[1] + g * 0.03 * it.r, p.pos[2])
        _d.setFromAxisAngle(it.eje, g * 0.5 * Math.sin(t * 3 + it.i))
        it.qs.copy(it.q).multiply(_d)
      } else if (it.kind === 'flota') {
        pos.set(
          p.pos[0] + Math.sin(t * 0.21 + it.i) * 0.012 + it.dir.x * b * (0.25 + 0.55 * it.r),
          p.pos[1] + Math.sin(t * 0.17 + it.i * 1.3) * 0.016 + it.dir.y * b * (0.25 + 0.55 * it.r),
          p.pos[2] + Math.cos(t * 0.19 + it.i * 0.7) * 0.012 + it.dir.z * b * (0.25 + 0.55 * it.r),
        )
        _d.setFromAxisAngle(it.eje, Math.sin(t * 0.3 + it.i) * 0.12 + b * (1.5 + it.r * 3))
        it.qs.copy(it.q).multiply(_d)
      } else if (it.estado === 'espera') {
        esc = 0
        if ((it.t -= dt) <= 0) lanzar(it)
        else if (t < 0.2 && it.t < 10) lanzar(it, 0.3 + Math.random() * 1.2) // algunos ya en el aire al cargar
      } else if (it.estado === 'cae') {
        it.edad += dt; it.nolanda -= dt
        const k = libertad(pos), sp = 1 + 0.9 * mov
        const wx = Math.sin(t * 0.23 + pos.y * 1.3 + pos.z * 0.7) * 0.12 + Math.sin(t * 0.11 + 1.7) * 0.08 + inp.x * 0.22 + Math.cos(it.edad * 1.7 + it.ph) * 0.05
        const wz = Math.cos(t * 0.19 + pos.x * 1.1) * 0.07 + Math.sin(it.edad * 1.3 + it.ph) * 0.04
        const wy = -it.caida + Math.sin(t * 0.31 + pos.x * 2) * 0.03 + inp.y * 0.04
        const gx = pos.x, gy = pos.y - 0.9, gz = pos.z + 0.2, gl = Math.hypot(gx, gy, gz) || 1
        const kk = k * sp * dt
        pos.x += (wx + (gx / gl) * 1.1 * g) * kk
        pos.y += (wy + (gy / gl) * 0.5 * g + 0.15 * g) * kk
        pos.z += (wz + (gz / gl) * 1.1 * g) * kk
        if (Math.abs(pos.x) > hx * 1.4) pos.x = -Math.sign(pos.x) * hx * 1.35
        empujar(pos)
        _d.setFromAxisAngle(it.eje, it.w * dt * (0.3 + 0.7 * k) * (sp + g * 2))
        it.qs.multiply(_d).normalize()
        esc *= ss(0, 1.2, it.edad)
        if (pos.y <= 0.004 && it.nolanda <= 0) {
          it.estado = 'posado'; it.t = 18 + Math.random() * 14; pos.y = 0.003
          it.qflat.setFromAxisAngle(_ey, Math.random() * 6.28)
        } else if (it.edad > it.vida) { it.estado = 'sale'; it.ts = 1.5 }
      } else if (it.estado === 'posado') {
        it.qs.slerp(it.qflat, 1 - Math.exp(-dt * 3))
        if ((it.t -= dt) <= 0) { it.estado = 'sale'; it.ts = 1.5 }
      } else { // sale: se encoge sin moverse
        it.ts -= dt
        esc *= Math.max(it.ts, 0) / 1.5
        if (it.ts <= 0) { it.estado = 'espera'; it.t = Math.random() * 3 }
      }
      _o.position.copy(pos)
      _o.quaternion.copy(it.qs)
      _o.scale.setScalar(Math.max(esc, 0.0001))
      _o.updateMatrix()
      it.mesh.setMatrixAt(it.k, _o.matrix)
    }
    for (const m of Object.values(refs.current)) m.instanceMatrix.needsUpdate = true
  })

  return Object.entries(grupos).map(([tipo, g]) => (
    <instancedMesh
      key={tipo}
      ref={(m) => {
        if (!m) return
        refs.current[tipo] = m
        g.items.forEach((it, k) => {
          it.mesh = m; it.k = k
          const u = rnd(it.i + 21)
          _col.copy(_a).lerp(_b, u * 0.8); if (u > 0.78) _col.lerp(_w, 0.7)
          m.setColorAt(k, _col)
        })
        m.instanceColor.needsUpdate = true
      }}
      args={[g.geo, mat, g.items.length]}
      frustumCulled={false}
    />
  ))
}

export default function Scene({ tema, input, abierto, onToggle, fx, onListo }) {
  const { camera, size, scene, gl } = useThree()
  const gltf = useGLTF(URL_BASE + 'vitrina.glb')
  const movil = tema.id === 'movil'
  const [brush, pintura] = useTexture([URL_BASE + `tex/brush_d_${movil ? '1k' : '2k'}.webp`, URL_BASE + 'tex/pintura.jpg'])

  useMemo(() => {
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy())
    brush.wrapS = brush.wrapT = THREE.RepeatWrapping
    brush.colorSpace = THREE.SRGBColorSpace
    brush.repeat.set(1.6, 1.6)
    brush.anisotropy = aniso
    brush.needsUpdate = true
    pintura.colorSpace = THREE.SRGBColorSpace
    pintura.anisotropy = aniso
    pintura.needsUpdate = true
    if ('transmissionResolutionScale' in gl) gl.transmissionResolutionScale = 1 // escala entera: con 0.8 el buffer de transmisión tenía tamaño fraccionario y en iOS salía negro
  }, [brush, pintura, gl, movil])

  const mBase = useMemo(() => crearBase(brush, tema), [brush, tema])
  const mVidrio = useMemo(() => crearVidrio(brush, tema), [brush, tema])
  const mMarco = useMemo(() => new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(0.7, 0.5, 0.18), metalness: 1, roughness: 0.3, envMapIntensity: 1.2 }), [])
  const mLienzo = useMemo(() => crearLienzo(pintura), [pintura])
  // El fondo se dibuja en WebGL para que el cristal (transmisión) refracte el fondo real y se vea limpio
  useMemo(() => {
    const f = tema.fondoGL, N = 512, c = document.createElement('canvas')
    c.width = c.height = N
    const g = c.getContext('2d')
    g.fillStyle = f.stops[f.stops.length - 1][1]; g.fillRect(0, 0, N, N)
    if (f.lineal) {
      const gl_ = g.createLinearGradient(0, 0, 0, N)
      f.stops.forEach(([o, col]) => gl_.addColorStop(o, col))
      g.fillStyle = gl_; g.fillRect(0, 0, N, N)
    } else {
      g.translate(f.cx * N, f.cy * N); g.scale(f.rx, f.ry)
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, N)
      f.stops.forEach(([o, col]) => gr.addColorStop(o, col))
      g.fillStyle = gr; g.fillRect(-4 * N, -4 * N, 8 * N, 8 * N)
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    scene.background = t
    scene.backgroundIntensity = 1
  }, [tema.fondoGL, scene])
  useMemo(() => { gl.toneMapping = tema.tono === 'neutral' ? THREE.NeutralToneMapping : THREE.AgXToneMapping }, [tema, gl])
  const brillo = useMemo(() => (tema.brillo ? texturaBrillo(tema.brillo.color) : null), [tema])

  const geos = useMemo(() => {
    const rb = (w, h, d, r = MED.bisel) => new RoundedBoxGeometry(w, h, d, 3, r)
    return {
      zocalo: rb(MED.zocalo.lado, MED.zocalo.alto, MED.zocalo.lado),
      cuerpo: rb(MED.cuerpo.lado, MED.alturaBase - MED.zocalo.alto - MED.tapa.alto, MED.cuerpo.lado),
      tapa: rb(MED.tapa.lado, MED.tapa.alto, MED.tapa.lado),
      vitrina: new RoundedBoxGeometry(MED.vitrina.lado, MED.vitrina.alto, MED.vitrina.lado, 2, MED.vitrina.bisel),
      repisa: rb(REPISA.ancho, REPISA.alto, REPISA.fondo, 0.003),
      lienzo: new THREE.PlaneGeometry(LIENZO.ancho, LIENZO.alto),
    }
  }, [])

  // Marco del GLB (si falta, uno procedural) e inclinación real medida sobre su geometría
  const { marco, tilt } = useMemo(() => {
    const nodo = gltf.nodes.marco
    if (!nodo) return { marco: null, tilt: LIENZO.inclinacion }
    const m = nodo.clone(); m.traverse((o) => { if (o.isMesh) o.material = mMarco })
    const pos = nodo.geometry.attributes.position
    let yMin = 9, yMax = -9
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); yMin = Math.min(yMin, y); yMax = Math.max(yMax, y) }
    let zt = 0, nt = 0, zb = 0, nb = 0
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      if (y > yMax - 0.01) { zt += pos.getZ(i); nt++ } else if (y < yMin + 0.01) { zb += pos.getZ(i); nb++ }
    }
    return { marco: m, tilt: Math.atan2(zt / nt - zb / nb, yMax - yMin) }
  }, [gltf, mMarco])

  const focoCuadro = useMemo(() => new THREE.Object3D(), [])
  const fxv = useRef(fx ? 1 : 0)
  const cuadros = useRef(0)
  const gust = useRef(0), vista = useRef({ hx: 0.9, d: 3.5, th: 0.54, my: 0.66 }), prevAb = useRef(abierto)
  const rig = useRef(), obra = useRef(), prog = useRef(abierto ? 1 : 0), burst = useRef(0), tiempo = useRef(0), cur = useRef({ x: 0, y: 0 })
  const cen = new THREE.Vector3(...LIENZO.centro)

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    if (cuadros.current < 6 && ++cuadros.current === 6) onListo?.()
    tiempo.current += dt
    // progreso de la apertura (lineal en el tiempo, con curvas por fase)
    const dur = abierto ? 2.2 : 1.4
    prog.current = Math.min(1, Math.max(0, prog.current + (abierto ? dt : -dt) / dur))
    const p = prog.current
    const gl_ = ss(0, 0.62, p), e = inOut(ss(0.18, 1, p))
    burst.current = ss(0.05, 0.75, p)

    if (prevAb.current !== abierto) { prevAb.current = abierto; gust.current = 1 }
    gust.current *= Math.exp(-dt * 0.6)
    mVidrio.userData.uniforms.uReveal.value = gl_
    mVidrio.userData.uniforms.uSweep.value = cur.current.x * 0.7 + Math.sin(tiempo.current * 0.25) * 0.15 + 0.05
    fxv.current += ((fx ? 1 : 0) - fxv.current) * (1 - Math.exp(-dt * 4))
    const U = mLienzo.userData.uniforms
    U.uTime.value = tiempo.current
    U.uFx.value = fxv.current
    U.uAmp.value = 0.0014 + 0.011 * Math.sin(Math.PI * p)
    U.uSweep.value = -0.3 + 1.8 * ss(0, 0.5, (tiempo.current % 9) / 9) + cur.current.x * 0.12
    U.uGlow.value = 0.18 + 0.5 * e

    // entrada suavizada
    const k = 1 - Math.exp(-dt * 5)
    cur.current.x += (input.current.x - cur.current.x) * k
    cur.current.y += (input.current.y - cur.current.y) * k
    const cx = cur.current.x, cy = cur.current.y

    // cámara ajustada al tamaño de pantalla
    const c = tema.camara, th = Math.tan((c.fov * Math.PI) / 360) * 2, aspect = size.width / size.height
    const d = Math.max(OBJ.alto / tema.llenoAlto / th, OBJ.ancho / tema.llenoAncho / (th * aspect))
    const el = (c.elevacion * Math.PI) / 180
    camera.position.set(0, c.mirarY + Math.sin(el) * d, Math.cos(el) * d)
    camera.lookAt(0, c.mirarY, 0)
    camera.updateMatrixWorld()
    vista.current = { hx: Math.max(0.8, 0.7 * th * d * aspect), d, th, my: c.mirarY }

    // paralaje: el conjunto gira, la luz reflejada barre el cristal
    const par = 1 - 0.65 * e
    rig.current.rotation.y = cx * tema.parallax.yaw * par
    rig.current.rotation.x = -cy * tema.parallax.pitch * par
    scene.environmentRotation.y = -cx * 0.9 + Math.sin(tiempo.current * 0.15) * 0.05

    // la vitrina se disuelve; el cristal deja de pintarse al final (ahorra la pasada de transmisión)
    mVidrio.visible = gl_ < 0.995

    // la obra vuela hasta la cámara
    const dist = Math.max(MARCO.alto / (0.8 * th), MARCO.ancho / (0.9 * th * aspect))
    const fwd = _v.set(0, c.mirarY, 0).sub(camera.position).normalize()
    const objetivo = camera.position.clone().addScaledVector(fwd, dist)
    obra.current.position.copy(cen).lerp(objetivo, e)
    const gObj = camera.quaternion.clone().multiply(_q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -tilt))
    obra.current.quaternion.identity().slerp(gObj, e)
  })

  const hover = (v) => { if (tema.id === 'escritorio') document.body.style.cursor = v ? 'pointer' : '' }

  return (
    <>
      <Environment key={"env-" + tema.mood} resolution={256} frames={1}>
        <color attach="background" args={[tema.envFondo]} />
        {tema.formas.map((f, i) => (
          <Lightformer key={i} form="rect" color={f.color} intensity={f.intensidad} position={f.pos} scale={f.escala}
            onUpdate={(s) => s.lookAt(0, 1, 0)} />
        ))}
      </Environment>

      <directionalLight color={tema.luzClave.color} intensity={tema.luzClave.intensidad * 0.12} position={tema.luzClave.pos} castShadow={false} />
      <spotLight color={tema.luzClave.color} intensity={tema.luzClave.intensidad} angle={0.5} penumbra={1} decay={2}
        position={[-0.9, 2.3, 1.6]} target={focoCuadro} />
      {/* foco de galería sobre la obra */}
      <spotLight color={tema.foco.color} intensity={tema.foco.intensidad} angle={0.42} penumbra={0.9} decay={2}
        position={[0.25, 2.4, 1.1]} target={focoCuadro} />
      <primitive object={focoCuadro} position={[0, 0.95, 0.04]} />
      {/* luz suave lila dentro de la vitrina: ilumina pétalos y marco desde dentro */}
      <pointLight color={tema.interior.color} intensity={tema.interior.intensidad} distance={1.6} decay={2} position={[0.1, 0.78, 0.28]} />
      {tema.lateral && <pointLight color={tema.lateral.color} intensity={tema.lateral.intensidad} distance={2.2} decay={2} position={tema.lateral.pos} />}

      <ContactShadows key={"sombra-" + tema.mood} position={[0, 0.0005, 0]} opacity={tema.sombra.opacidad} scale={tema.sombra.escala}
        blur={2.6} far={1.8} resolution={512} frames={1} color={tema.sombra.color} />

      {brillo && (
        <mesh position={[0, 0.9, -1.4]} scale={4.2}>
          <planeGeometry />
          <meshBasicMaterial map={brillo} transparent opacity={tema.brillo.opacidad} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}

      <group
        ref={rig}
        position={[0, 0, 0]}
        onClick={(ev) => { if (ev.delta < 8) { ev.stopPropagation(); onToggle() } }}
        onPointerOver={() => hover(true)}
        onPointerOut={() => hover(false)}
      >
        <group position={[0, 0, 0]}>
          <mesh geometry={geos.zocalo} material={mBase} position={[0, MED.zocalo.alto / 2, 0]} />
          <mesh geometry={geos.cuerpo} material={mBase} position={[0, MED.zocalo.alto + (MED.alturaBase - MED.zocalo.alto - MED.tapa.alto) / 2, 0]} />
          <mesh geometry={geos.tapa} material={mBase} position={[0, MED.alturaBase - MED.tapa.alto / 2, 0]} />
          <mesh geometry={geos.repisa} material={mBase} position={[0, (escena.partes?.marco?.min[1] ?? 0.613) - REPISA.alto / 2, REPISA.z]} />
        </group>

        <group ref={obra} position={LIENZO.centro}>
          {marco && <primitive object={marco} position={[-LIENZO.centro[0], -LIENZO.centro[1], -LIENZO.centro[2]]} />}
          <mesh geometry={geos.lienzo} material={mLienzo} rotation={[tilt, 0, 0]} />
        </group>

        <mesh geometry={geos.vitrina} material={mVidrio} position={[0, MED.alturaBase + MED.vitrina.alto / 2, 0]} />

        {tema.rayos && <Rayos cfg={tema.rayos} visible={fx} tiempo={tiempo} />}
        <Petalos gltf={gltf} burst={burst} tiempo={tiempo} gust={gust} vista={vista} input={input} pool={movil ? 12 : 18} />
      </group>
      <LuzPantalla cfg={tema.pantalla} />
      <Ambiente tema={tema} visible={fx} tiempo={tiempo} />
    </>
  )
}
