# Vitrina web (prototipo, paso 2)

    npm install
    npm run dev            # PC:  http://localhost:5173  (?tema=movil / ?tema=escritorio para forzar el look)
    npm run dev -- --host  # para abrirlo desde el móvil en tu wifi (el giroscopio exige HTTPS, ver abajo)
    npm run build          # genera dist/ para subir a Netlify / Vercel / GitHub Pages (HTTPS = giroscopio funciona)

- Móvil: mueve el dedo o inclina el teléfono (en iPhone pulsa "Activar movimiento"). Toca la vitrina para abrirla; ✕, Esc o tocar fuera cierran.
- Texto de la cartela: src/config.js (OBRA). Colores/luces por tema: src/config.js (TEMAS).
- ?abierto=1 arranca con la vitrina ya abierta (útil para probar).
"# Museum" 
