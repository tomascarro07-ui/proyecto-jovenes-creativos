// Ayudas para los BOLETINES (los números de la publicación de Nodo Cultural).
//
// Los boletines ya NO se cargan en el código: se suben desde el panel de administración (/admin → Boletines).
// Cada boletín llega del servidor con esta forma:
//   { id, numero, titulo, edicion, descripcion, mes, anio, imagenes: [urls en orden], ancho, alto,
//     secciones: [{ titulo, texto }], archivo (PDF opcional, '' si no hay) }

// "01", "02"... para mostrar el número.
export const idDeNumero = (boletin) => String(boletin.numero).padStart(2, '0')

export const totalPaginas = (boletin) => boletin.imagenes.length

export const aspectoDe = (boletin) => [boletin.ancho || 148, boletin.alto || 210]

export const rutaBoletin = (boletin, pagina) => `/boletines/${boletin.numero}${pagina && pagina > 1 ? `?pagina=${pagina}` : ''}`

// Dirección de la imagen de una página (numero empieza en 1).
export const urlPagina = (boletin, numero) => boletin.imagenes[numero - 1]

export function limitarPagina(valor, total) {
  const numero = Math.trunc(Number(valor))
  if (!Number.isFinite(numero) || numero < 1) return 1
  return Math.min(numero, total)
}

// Vistas del lector. La tapa va sola; después se agrupan de a dos (2-3, 4-5...). Si queda una página suelta
// al final (la contratapa en un boletín de páginas pares), va sola.
export function armarVistas(total, dosPaginas) {
  const vistas = []
  if (!dosPaginas) {
    for (let pagina = 1; pagina <= total; pagina++) vistas.push([pagina])
    return vistas
  }
  vistas.push([1])
  for (let pagina = 2; pagina <= total; pagina += 2) {
    vistas.push(pagina + 1 <= total ? [pagina, pagina + 1] : [pagina])
  }
  return vistas
}

export function vistaDePagina(vistas, pagina) {
  const posicion = vistas.findIndex((vista) => vista.includes(pagina))
  return posicion === -1 ? 0 : posicion
}

const LOCALES = { es: 'es-UY', en: 'en-GB', pt: 'pt-BR' }

export function mesYAnio(boletin, idioma) {
  const fecha = new Date(Date.UTC(boletin.anio, boletin.mes - 1, 1))
  const texto = fecha.toLocaleDateString(LOCALES[idioma] || 'es-UY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
