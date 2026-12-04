// Catálogo de La revista de Nodo Cultural.
//
// Para publicar un número nuevo:
//   1. Exportá el PDF EN ORDEN DE LECTURA (una página por hoja, no el archivo "para imprimir" armado en pliegos).
//   2. Convertí cada página a imagen y guardalas en  public/revistas/<id>/  con los nombres 01.webp, 02.webp, ...
//      (ver public/revistas/LEEME.txt).
//   3. Copiá el PDF a esa misma carpeta y poné su ruta en `pdf`. Mientras sea null, el sitio no muestra botones de descarga.
//   4. Sumá el número a la lista REVISTAS (el más nuevo primero) y sus textos en src/i18n/es.js, en.js y pt.js
//      (claves rev.n<id>.*).
//
// IMPORTANTE: `paginas`, `indice` y `secciones` de abajo hay que confirmarlos contra el PDF final.
export const REVISTAS = [
  {
    id: '01',
    numero: 1,
    titulo: 'La cultura que nos conecta',
    edicion: 'inaugural',
    mes: 12,
    anio: 2026,
    paginas: 16,
    aspecto: [148, 210],
    carpeta: '/revistas/01',
    extension: 'webp',
    pdf: null,
    // Cada entrada: { clave: 'texto del título en i18n', pagina: número }. Se muestra en el botón "Índice" del lector.
    // Está vacío a propósito: se completa cuando la paginación del PDF final esté confirmada.
    indice: [],
    // Claves de i18n para "Dentro de este número" (rev.n01.s1.t y rev.n01.s1.d, etc.). Confirmar contra el PDF final.
    secciones: ['s1', 's2', 's3', 's4', 's5'],
  },
]

export const ultimaRevista = () => REVISTAS[0]

export function buscarRevista(valor) {
  const buscado = String(valor === undefined || valor === null ? '' : valor).trim()
  if (!buscado) return null
  return REVISTAS.find((revista) => revista.id === buscado || String(revista.numero) === buscado) || null
}

export const rutaRevista = (revista, pagina) => `/revista/${revista.id}${pagina && pagina > 1 ? `?pagina=${pagina}` : ''}`

export function urlPagina(revista, numero) {
  return `${revista.carpeta}/${String(numero).padStart(2, '0')}.${revista.extension}`
}

export function limitarPagina(valor, total) {
  const numero = Math.trunc(Number(valor))
  if (!Number.isFinite(numero) || numero < 1) return 1
  return Math.min(numero, total)
}

// Vistas del lector. La tapa va sola; después se agrupan de a dos (2-3, 4-5...). Si queda una página suelta
// al final (la contratapa en una revista de páginas pares), va sola.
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

export function mesYAnio(revista, idioma) {
  const fecha = new Date(Date.UTC(revista.anio, revista.mes - 1, 1))
  const texto = fecha.toLocaleDateString(LOCALES[idioma] || 'es-UY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
