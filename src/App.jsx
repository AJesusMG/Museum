import { Suspense, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor, useProgress } from '@react-three/drei'
import * as THREE from 'three'
import Scene from './Scene.jsx'
import Titulo from './Titulo.jsx'
import { useMusica } from './musica.js'
import { URL_BASE, elegirDispositivo, luzInicial, construirTema, LUCES, ORDEN_LUCES, OBRA } from './config.js'

const INVERTIR_GIRO = false // pon true si el movimiento del giroscopio se siente al revés
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

export default function App() {
  const dispositivo = useMemo(elegirDispositivo, [])
  const [luz, setLuz] = useState(() => luzInicial(dispositivo))
  const snapRef = useRef(null)   // copia congelada de la imagen anterior para fundir entre iluminaciones
  const estado3D = useRef(null)
  const tema = useMemo(() => construirTema(dispositivo, luz), [dispositivo, luz])
  const cambiarLuz = useCallback((id) => {
    if (id === luz) return
    const st = estado3D.current, snap = snapRef.current
    if (st && snap) {
      // 1) congela el fotograma actual en un canvas 2D encima  2) cambia la luz debajo  3) funde la copia hasta desaparecer
      st.gl.render(st.scene, st.camera)
      const src = st.gl.domElement
      snap.width = src.width; snap.height = src.height
      snap.getContext('2d').drawImage(src, 0, 0)
      snap.style.transition = 'none'; snap.style.opacity = '1'
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
        snap.style.transition = 'opacity 1.3s cubic-bezier(.4,0,.2,1)'; snap.style.opacity = '0'
      }, 150)))
    }
    setLuz(id)
    try { localStorage.setItem('vitrina-luz', id) } catch {}
  }, [luz])
  const [abierto, setAbierto] = useState(() => new URLSearchParams(location.search).has('abierto'))
  const [dpr, setDpr] = useState(dispositivo.dpr[1])
  const [fx, setFx] = useState(() => {
    try {
      const q = new URLSearchParams(location.search).get('fx')
      if (q === '0' || q === '1') return q === '1'
      const g = localStorage.getItem('vitrina-fx')
      if (g === '0' || g === '1') return g === '1'
    } catch {}
    return !(navigator.deviceMemory && navigator.deviceMemory <= 2) // equipos muy modestos arrancan con efectos apagados
  })
  const cambiarFx = useCallback((v) => { setFx(v); try { localStorage.setItem('vitrina-fx', v ? '1' : '0') } catch {} }, [])
  const [giro, setGiro] = useState('no') // no | pedir | on
  const input = useRef({ x: 0, y: 0 })
  const ref = useRef({ b: null, g: null })
  const { progress, active } = useProgress()
  const [escenaLista, setEscenaLista] = useState(false)
  const [minimo, setMinimo] = useState(false)
  useEffect(() => { const t = setTimeout(() => setMinimo(true), 1600); return () => clearTimeout(t) }, [])
  // Red de seguridad iOS: un cambio mínimo de resolución una vez cargada la escena reinicia los buffers internos del cristal
  useEffect(() => {
    if (!escenaLista) return
    const t = setTimeout(() => setDpr((d) => Math.max(1, +(d - 0.01).toFixed(2))), 600)
    return () => clearTimeout(t)
  }, [escenaLista])
  const musica = useMusica(URL_BASE + 'audio/music.mp3', { abierto, listo: escenaLista })
  const cargado = !active && progress >= 100 && escenaLista && minimo // assets + primeros fotogramas + tiempo mínimo

  const onOri = useCallback((e) => {
    if (e.gamma == null || e.beta == null) return
    const r = ref.current
    if (r.b == null) { r.b = e.beta; r.g = e.gamma }
    r.b += (e.beta - r.b) * 0.006 // recentra lentamente: sostener el móvil en otro ángulo sigue funcionando
    r.g += (e.gamma - r.g) * 0.006
    const s = INVERTIR_GIRO ? -1 : 1
    input.current.x = clamp(((e.gamma - r.g) / 22) * s, -1, 1)
    input.current.y = clamp((-(e.beta - r.b) / 22) * s, -1, 1)
    setGiro('on')
  }, [])

  const activarGiro = useCallback(async () => {
    const D = window.DeviceOrientationEvent
    if (!D) return
    if (typeof D.requestPermission === 'function') {
      try { if ((await D.requestPermission()) !== 'granted') return } catch { return }
    }
    window.removeEventListener('deviceorientation', onOri)
    window.addEventListener('deviceorientation', onOri)
  }, [onOri])

  useEffect(() => {
    const D = window.DeviceOrientationEvent
    if (dispositivo.id !== 'movil' || !D) return
    if (typeof D.requestPermission === 'function') setGiro('pedir')
    else window.addEventListener('deviceorientation', onOri)
    return () => window.removeEventListener('deviceorientation', onOri)
  }, [dispositivo, onOri])

  // ratón / dedo
  useEffect(() => {
    const mover = (e) => {
      if (giro === 'on' && e.pointerType !== 'mouse') return
      if (e.pointerType !== 'mouse' && e.buttons === 0 && e.pressure === 0) return
      input.current.x = (e.clientX / window.innerWidth) * 2 - 1
      input.current.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    const soltar = (e) => { if (e.pointerType !== 'mouse' && giro !== 'on') input.current.x = input.current.y = 0 }
    const tecla = (e) => e.key === 'Escape' && setAbierto(false)
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('keydown', tecla) }
  }, [giro])

  const alternar = useCallback(() => {
    setAbierto((a) => !a)
    if (giro === 'pedir') { setGiro('no'); activarGiro() }
  }, [giro, activarGiro])

  return (
    <div className="raiz" style={{ position: 'fixed', inset: 0, background: tema.fondo, '--ui': tema.colorUI, '--acento': tema.acento, '--velo': tema.fondo }}>
      <Canvas
        dpr={dpr}
        camera={{ fov: dispositivo.camara.fov, near: 0.05, far: 40, position: [0, 1, 4] }}
        gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
        onCreated={(st) => { st.gl.toneMappingExposure = 1; estado3D.current = st }}
        onPointerMissed={() => abierto && setAbierto(false)}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} onFallback={() => setFx(false)} />
        <Suspense fallback={null}>
          <Scene tema={tema} input={input} abierto={abierto} onToggle={alternar} fx={fx} onListo={() => setEscenaLista(true)} />
        </Suspense>
      </Canvas>

      <canvas ref={snapRef} className="snap" />
      <div className="ui">
        <div className={'pista' + (abierto || !cargado ? ' oculta' : '')}>{tema.pista}</div>
        <Titulo visible={abierto} texto={OBRA.titulo} fx={fx} />
        <button className={'btn cerrar' + (abierto ? ' visible' : '')} onClick={() => setAbierto(false)} aria-label="Close">✕</button>
        <div className={'luces' + (abierto ? ' oculta' : '')} role="group" aria-label="Lighting">
          {ORDEN_LUCES.map((id) => (
            <button key={id} className={'luz' + (id === luz ? ' activa' : '')} aria-pressed={id === luz} onClick={() => cambiarLuz(id)}>
              <i className={'punto ' + id} />{LUCES[id].etiqueta}
            </button>
          ))}
        </div>
        <div className="barra">
          <button className="btn fx" aria-pressed={fx} onClick={() => cambiarFx(!fx)}>
            Effects · {fx ? 'on' : 'off'}
          </button>
          {!musica.error && (
            <button className="btn sonido" aria-pressed={musica.sonando} onClick={musica.alternar}>
              <span className={'eq' + (musica.sonando ? ' on' : '')} aria-hidden="true"><i /><i /><i /></span>
              Sound · {musica.sonando ? 'on' : 'off'}
            </button>
          )}
        </div>
        {giro === 'pedir' && cargado && !abierto && (
          <button className="btn giro" onClick={() => { setGiro('no'); activarGiro() }}>Enable motion</button>
        )}
      </div>
      <div className={'carga' + (cargado ? ' fuera' : '')}>
        <div className="carga-in">
          <span className="carga-t">Loading</span>
          <i className="carga-l"><b style={{ transform: `scaleX(${Math.max(progress, 4) / 100})` }} /></i>
        </div>
      </div>
    </div>
  )
}
