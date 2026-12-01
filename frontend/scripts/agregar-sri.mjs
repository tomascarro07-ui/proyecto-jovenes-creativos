// ============================================================================
// Agrega "integrity" (SRI) a los archivos que index.html carga desde internet.
// ----------------------------------------------------------------------------
// ¿Para qué? Si algún día una CDN (jsdelivr, unpkg, cdnjs) fuera hackeada y
// cambiaran Bootstrap o Leaflet por una versión maliciosa, el navegador
// compara el archivo con esta "huella digital" (hash SHA-384) y NO lo ejecuta
// si no coincide. Es una de las defensas más importantes contra ataques a la
// cadena de suministro.
//
// Uso (necesita internet, una sola vez; después se hace commit de index.html):
//     npm run sri
//
// El script es idempotente: lo que ya tiene integrity no se toca.
// Las fuentes de Google Fonts se saltean a propósito: Google entrega un CSS
// distinto según el navegador, así que no tiene una huella fija.
// ============================================================================
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const OMITIR = ['fonts.googleapis.com', 'fonts.gstatic.com']

export function huella(bytes) {
  return 'sha384-' + createHash('sha384').update(bytes).digest('base64')
}

// Recibe el HTML y una función que descarga una URL y devuelve sus bytes.
export async function agregarIntegridad(html, descargar) {
  const etiquetas = html.match(/<(?:script|link)\b[^>]*>/gi) || []
  let resultado = html
  const cambios = []
  for (const etiqueta of etiquetas) {
    const url = /(?:src|href)="(https:\/\/[^"]+)"/i.exec(etiqueta)
    if (!url) continue
    if (/\bintegrity=/i.test(etiqueta)) continue
    if (/<link\b/i.test(etiqueta) && !/rel="stylesheet"/i.test(etiqueta)) continue
    if (OMITIR.some((host) => url[1].includes(host))) continue
    const bytes = await descargar(url[1])
    const nueva = etiqueta.replace(/\s*\/?>$/, (cierre) => ` integrity="${huella(bytes)}" crossorigin="anonymous"${cierre.trim() === '/>' ? ' />' : '>'}`)
    resultado = resultado.replace(etiqueta, nueva)
    cambios.push(url[1])
  }
  return { html: resultado, cambios }
}

async function descargarDeInternet(url) {
  const respuesta = await fetch(url)
  if (!respuesta.ok) throw new Error(`No se pudo descargar ${url} (${respuesta.status})`)
  return Buffer.from(await respuesta.arrayBuffer())
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ruta = new URL('../index.html', import.meta.url)
  const original = await readFile(ruta, 'utf8')
  const { html, cambios } = await agregarIntegridad(original, descargarDeInternet)
  if (cambios.length === 0) {
    console.log('No había nada para agregar: todos los archivos externos ya tienen integrity (o son fuentes de Google).')
  } else {
    await writeFile(ruta, html)
    console.log('Se agregó integrity a:\n - ' + cambios.join('\n - '))
    console.log('\nAhora hacé commit de index.html y volvé a desplegar.')
  }
}
