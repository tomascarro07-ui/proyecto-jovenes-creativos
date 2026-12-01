import { tt } from '../i18n/motor'
export const CENTRO_COLONIA = [-34.4715, -57.852]
export const LIMITES_COLONIA = [[-34.6, -58.05], [-34.3, -57.6]]
// Mapa base: Esri "World Street Map" (datos de OpenStreetMap y otras fuentes). No pide clave y tiene teselas reales hasta
// el zoom 19, así que las calles se ven nítidas al acercar. Con detectRetina, las pantallas de alta densidad piden
// la teselas del nivel siguiente. (La capa gris claro que usábamos antes solo llega al zoom 16: al acercar más, el
// navegador estiraba la imagen y se pixelaba. CARTO se probó y pide clave de API desde 2025, por eso no se usa.)
// Para cambiar de proveedor alcanza con tocar este archivo: el resto del sitio solo llama a capaBase().
const ESRI_ATRIBUCION = 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, OpenStreetMap contributors'

export function capaBase() {
  return window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxNativeZoom: 19, maxZoom: 19, detectRetina: true, attribution: ESRI_ATRIBUCION, className: 'nc-base-suave',
  })
}

// Esta base ya trae los nombres de calles dibujados, por eso esta capa quedó vacía. Se deja para que
// MuseoDetalle y el selector de ubicación del admin sigan funcionando sin cambios.
export function capaCalles() {
  return window.L.layerGroup()
}

const SIN_IMAGEN = 'IMAGEN_MUSEO'
export const tieneImagen = (museo) => Boolean(museo.imagen) && museo.imagen !== SIN_IMAGEN

export function fechaLocal(fecha) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha || '')
  return partes ? new Date(+partes[1], +partes[2] - 1, +partes[3]) : null
}

export function porFecha(primero, segundo) {
  return (primero.fecha || '9999').localeCompare(segundo.fecha || '9999') || (primero.hora || '').localeCompare(segundo.hora || '')
}

export const ACTIVIDADES = {
  museo: { get nombre() { return tt('tipo.museo') }, get plural() { return tt('tipo.museo.p') }, icono: 'fa-landmark', url: (id) => `/museos/${encodeURIComponent(id)}` },
  charla: { get nombre() { return tt('tipo.charla') }, get plural() { return tt('tipo.charla.p') }, icono: 'fa-microphone-lines', url: (id) => `/charlas/${encodeURIComponent(id)}` },
  taller: { get nombre() { return tt('tipo.taller') }, get plural() { return tt('tipo.taller.p') }, icono: 'fa-palette', url: (id) => `/cursos/${encodeURIComponent(id)}` },
  recorrido: { get nombre() { return tt('tipo.recorrido') }, get plural() { return tt('tipo.recorrido.p') }, icono: 'fa-person-walking', url: (id) => `/recorridos/${encodeURIComponent(id)}` },
}
