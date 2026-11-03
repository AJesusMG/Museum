// Comprime la textura de pincel original (PNG de 4096 px, ~9 MB) a WebP para la web.
//   npm run texturas
// Genera public/tex/brush_d_1k.webp (móvil) y brush_d_2k.webp (escritorio).
import sharp from 'sharp'
import { existsSync, statSync } from 'node:fs'

const origen = 'assets_originales/brush_diffuse.png'
if (!existsSync(origen)) {
  console.error(`No encuentro ${origen}. Copia ahí tu brush_diffuse.png`)
  process.exit(1)
}

for (const [tam, nombre, calidad] of [[1024, 'brush_d_1k.webp', 88], [2048, 'brush_d_2k.webp', 88]]) {
  const destino = `public/tex/${nombre}`
  await sharp(origen).resize(tam, tam, { kernel: 'lanczos3' }).webp({ quality: calidad, effort: 5 }).toFile(destino)
  console.log(`${destino}  ${(statSync(destino).size / 1024).toFixed(0)} KB`)
}
