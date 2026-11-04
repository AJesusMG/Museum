import { useCallback, useEffect, useRef, useState } from 'react'

const PREF = 'vitrina-sonido'
const VOL = { normal: 0.6, abierto: 0.32 } // al abrir la vitrina la música baja para dejar lucir el título (0 a 1)
const SEG = { entrada: 7, cambio: 1.8, salida: 1.2 } // duración de los fundidos, en segundos
const leerPref = () => { try { return localStorage.getItem(PREF) !== '0' } catch { return true } }
const guardar = (v) => { try { localStorage.setItem(PREF, v ? '1' : '0') } catch {} }

/* Música de fondo.
   · Un <audio> normal (streaming, no se decodifica entero en memoria) conectado a un nodo de ganancia de Web Audio.
     Los fundidos los hace el hilo de audio (rampa exponencial, que suena más natural que una lineal) y por eso
     no se entrecortan aunque la pantalla esté ocupada animando la apertura de la vitrina.
     También funcionan en iPhone, donde el volumen de un <audio> no se puede cambiar por código.
   · Los navegadores exigen un gesto del usuario: arranca con el primer toque/clic en cualquier parte
     (salvo que se haya silenciado antes) o con el botón "Sound".
   · Se pausa sola si se cambia de pestaña o se bloquea el teléfono. */
export function useMusica(url, { abierto, listo }) {
  const audio = useRef(null)
  const ctx = useRef(null)
  const gain = useRef(null)
  const quiere = useRef(leerPref())
  const intentando = useRef(false)
  const retomar = useRef(false)
  const temporizador = useRef(0)
  const [sonando, setSonando] = useState(false)
  const [error, setError] = useState(false)

  const asegurar = useCallback(() => {
    if (audio.current) return audio.current
    const a = new Audio()
    a.loop = true; a.preload = 'auto'; a.src = url
    a.addEventListener('error', () => setError(true))
    audio.current = a
    return a
  }, [url])

  // la descarga empieza cuando la escena ya está lista, para no competir con el Loading
  useEffect(() => { if (listo) asegurar() }, [listo, asegurar])

  // Web Audio: se crea con el primer gesto (así el navegador lo permite)
  const grafo = useCallback(() => {
    if (ctx.current) return ctx.current
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    try {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch {} // iOS: que suene aunque el interruptor esté en silencio
      const c = new AC()
      const origen = c.createMediaElementSource(asegurar())
      const g = c.createGain()
      g.gain.value = 0.001
      origen.connect(g); g.connect(c.destination)
      ctx.current = c; gain.current = g
      return c
    } catch { return null }
  }, [asegurar])

  const rampa = useCallback((meta, seg) => {
    const g = gain.current, c = ctx.current
    if (g && c) {
      const t = c.currentTime, ahora = Math.max(g.gain.value, 0.001)
      g.gain.cancelScheduledValues(t)
      g.gain.setValueAtTime(ahora, t)
      g.gain.exponentialRampToValueAtTime(Math.max(meta, 0.001), t + seg)
    } else if (audio.current) {
      try { audio.current.volume = meta } catch {} // sin Web Audio: salto directo
    }
  }, [])

  const reproducir = useCallback(() => {
    if (intentando.current) return
    intentando.current = true
    clearTimeout(temporizador.current)
    const a = asegurar()
    const c = grafo()
    if (c) {
      c.resume?.()
      const t = c.currentTime
      gain.current.gain.cancelScheduledValues(t)
      gain.current.gain.setValueAtTime(Math.max(a.paused ? 0.001 : gain.current.gain.value, 0.001), t)
    }
    a.play().then(async () => {
      // El audio pasa por Web Audio: si el navegador lo dejó "suspendido" (autoplay sin gesto), sonaría en silencio.
      if (c && c.state !== 'running') {
        const ok = await Promise.race([c.resume().then(() => c.state === 'running'), new Promise((r) => setTimeout(() => r(false), 400))]).catch(() => false)
        if (!ok) { a.pause(); return } // sin permiso todavía: esperará al primer toque
      }
      quiere.current = true; guardar(true); setSonando(true)
      rampa(abierto ? VOL.abierto : VOL.normal, SEG.entrada)
    }).catch(() => {}).finally(() => { intentando.current = false })
  }, [asegurar, grafo, rampa, abierto])

  const detener = useCallback(() => {
    quiere.current = false; guardar(false); setSonando(false)
    rampa(0, SEG.salida)
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => { if (!quiere.current) audio.current?.pause() }, SEG.salida * 1000 + 100)
  }, [rampa])

  const alternar = useCallback(() => (sonando ? detener() : reproducir()), [sonando, detener, reproducir])

  // intenta arrancar sola en cuanto la escena está lista (casi siempre el navegador la bloquea hasta el primer toque)
  const autoIntento = useRef(false)
  useEffect(() => {
    if (!listo || autoIntento.current || !quiere.current) return
    autoIntento.current = true
    reproducir()
  }, [listo, reproducir])

  // primer gesto del usuario en cualquier parte de la página → arranca
  useEffect(() => {
    const eventos = ['pointerup', 'touchend', 'click']
    const inicio = (e) => {
      if (e.target?.closest?.('.sonido')) return // el botón lo gestiona él mismo
      if (!quiere.current) return
      reproducir()
    }
    eventos.forEach((n) => window.addEventListener(n, inicio, { passive: true }))
    return () => eventos.forEach((n) => window.removeEventListener(n, inicio))
  }, [reproducir])

  // baja el volumen al abrir la vitrina y lo sube al cerrarla
  const abiertoAntes = useRef(abierto)
  useEffect(() => {
    if (abiertoAntes.current === abierto) return
    abiertoAntes.current = abierto
    if (sonando) rampa(abierto ? VOL.abierto : VOL.normal, SEG.cambio)
  }, [abierto, sonando, rampa])

  // pausa si la página se oculta
  useEffect(() => {
    const f = () => {
      const a = audio.current
      if (!a) return
      if (document.hidden) { retomar.current = !a.paused; a.pause() }
      else if (retomar.current && quiere.current) { retomar.current = false; ctx.current?.resume?.(); a.play().catch(() => {}) }
    }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])

  useEffect(() => () => { clearTimeout(temporizador.current); audio.current?.pause() }, [])

  return { sonando, error, alternar }
}