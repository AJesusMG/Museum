import { AnimatePresence, motion } from 'motion/react'

// Título elegante: las letras entran una a una (desenfoque → nitidez), una línea fina se abre debajo
// y, con efectos activos, un destello suave recorre las letras. Librería: motion (Framer Motion).
const padre = { o: {}, v: { transition: { staggerChildren: 0.075, delayChildren: 0.85 } }, s: { transition: { staggerChildren: 0.02, staggerDirection: -1 } } }
const letra = {
  o: { opacity: 0, y: 16, filter: 'blur(10px)' },
  v: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 1, ease: [0.2, 0.7, 0.2, 1] } },
  s: { opacity: 0, filter: 'blur(6px)', transition: { duration: 0.25 } },
}
const filete = { o: { scaleX: 0, opacity: 0 }, v: { scaleX: 1, opacity: 1, transition: { duration: 1.4, ease: [0.2, 0.7, 0.2, 1] } }, s: { opacity: 0, transition: { duration: 0.2 } } }

export default function Titulo({ visible, texto, fx }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div className="titulo" variants={padre} initial="o" animate="v" exit="s">
          <div className="letras" role="heading" aria-level={1} aria-label={texto}>
            {[...texto].map((c, i) => (
              <motion.span key={i} aria-hidden="true" variants={letra} className={fx ? 'brilla' : ''} style={{ animationDelay: `${i * 0.22}s` }}>
                {c === ' ' ? ' ' : c}
              </motion.span>
            ))}
          </div>
          <motion.i className="filete" variants={filete} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}