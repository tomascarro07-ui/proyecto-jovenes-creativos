import { tt } from '../i18n/motor'
export const CENTRO_COLONIA = [-34.4715, -57.852]
export const LIMITES_COLONIA = [[-34.6, -58.05], [-34.3, -57.6]]
// Mapa base: CARTO "Positron" (datos de OpenStreetMap). Es gris claro y sobrio, y sus teselas existen hasta el
// zoom 20 y en versión @2x para pantallas de alta densidad ({r}), por eso las calles se ven nítidas al acercar.
// (Antes usábamos Esri, que solo llega al zoom 16: al acercar más, el navegador estiraba la imagen y se pixelaba.)
const CARTO = 'https://{s}.basemaps.cartocdn.com/'
const CARTO_ATRIBUCION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
const OPCIONES_CARTO = { subdomains: 'abcd', maxNativeZoom: 20, maxZoom: 20 }

export function capaBase() {
  return window.L.tileLayer(CARTO + 'light_nolabels/{z}/{x}/{y}{r}.png', { ...OPCIONES_CARTO, attribution: CARTO_ATRIBUCION })
}

// Nombres de calles y lugares: capa aparte para poder prenderla y apagarla.
export function capaCalles() {
  return window.L.tileLayer(CARTO + 'light_only_labels/{z}/{x}/{y}{r}.png', { ...OPCIONES_CARTO, pane: 'shadowPane' })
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
