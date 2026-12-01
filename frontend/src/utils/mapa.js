import { CENTRO_COLONIA } from './leaflet'

// Cuántos metros se asume que una persona camina por minuto (unos 4,8 km/h).
const METROS_POR_MINUTO = 80
// Los museos más lejos que esto del centro no entran en las rutas a pie (por ejemplo, el del Real de San Carlos).
const RADIO_RUTAS_METROS = 1200
const RADIO_TIERRA = 6371000

export const COLORES_RUTA = ['#B5532F', '#3B5F7A', '#3F6F50', '#7A5A8A', '#8A6A1F']

export function distanciaMetros(a, b) {
  const rad = (grados) => (grados * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * RADIO_TIERRA * Math.asin(Math.sqrt(h))
}

export const redondearDiez = (metros) => Math.round(metros / 10) * 10
export const minutosAPie = (metros) => Math.max(1, Math.round(metros / METROS_POR_MINUTO))

export function largoDeRuta(paradas) {
  let total = 0
  for (let i = 1; i < paradas.length; i++) total += distanciaMetros(paradas[i - 1], paradas[i])
  return total
}

// Agrupa los puntos que comparten lugar: un museo con sus actividades, o varias propuestas en las mismas coordenadas.
export function agruparPuntos(puntos) {
  const grupos = new Map()
  puntos.forEach((punto) => {
    const clave = punto.museoId ? 'm:' + punto.museoId : punto.lat.toFixed(4) + ',' + punto.lng.toFixed(4)
    if (!grupos.has(clave)) grupos.set(clave, [])
    grupos.get(clave).push(punto)
  })
  return Array.from(grupos.entries()).map(([clave, items]) => ({ clave, items }))
}

// Ordena los puntos para recorrerlos a pie: empieza por el más alejado del centro del conjunto
// (un extremo) y va siempre al más cercano que todavía no visitó.
export function ordenarPorCercania(puntos) {
  if (puntos.length < 3) return [...puntos]
  const centro = {
    lat: puntos.reduce((suma, punto) => suma + punto.lat, 0) / puntos.length,
    lng: puntos.reduce((suma, punto) => suma + punto.lng, 0) / puntos.length,
  }
  const pendientes = [...puntos]
  pendientes.sort((a, b) => distanciaMetros(b, centro) - distanciaMetros(a, centro))
  const orden = [pendientes.shift()]
  while (pendientes.length) {
    const ultimo = orden[orden.length - 1]
    let mejor = 0
    for (let i = 1; i < pendientes.length; i++) {
      if (distanciaMetros(ultimo, pendientes[i]) < distanciaMetros(ultimo, pendientes[mejor])) mejor = i
    }
    orden.push(pendientes.splice(mejor, 1)[0])
  }
  return orden
}

function ruta(id, tema, paradas, indice) {
  return { id, tema, completa: tema === null, paradas, metros: largoDeRuta(paradas), color: COLORES_RUTA[indice % COLORES_RUTA.length] }
}

// Arma las rutas a partir de los museos que hay cargados: un paseo por todos los del Barrio Histórico
// y una ruta por cada tipo de museo que tenga al menos dos.
export function construirRutas(museos) {
  const centro = { lat: CENTRO_COLONIA[0], lng: CENTRO_COLONIA[1] }
  const cercanos = museos.filter((museo) => distanciaMetros(museo, centro) <= RADIO_RUTAS_METROS)
  const rutas = []
  if (cercanos.length >= 3) rutas.push(ruta('paseo', null, ordenarPorCercania(cercanos), rutas.length))
  const porTema = new Map()
  cercanos.forEach((museo) => {
    if (!museo.subtitulo) return
    if (!porTema.has(museo.subtitulo)) porTema.set(museo.subtitulo, [])
    porTema.get(museo.subtitulo).push(museo)
  })
  porTema.forEach((lista, tema) => {
    if (lista.length >= 2) rutas.push(ruta('tema:' + tema, tema, ordenarPorCercania(lista), rutas.length))
  })
  return rutas
}

export const diaActual = () => Math.floor(Date.now() / 86400000)

// Un museo para sugerir hoy entre los que todavía no se marcaron como visitados; cambia cada día.
export function sugerirMuseo(museos, visitados, dia) {
  const pendientes = museos.filter((museo) => !visitados.has(museo.id))
  return pendientes.length ? pendientes[dia % pendientes.length] : null
}

// Los museos más cercanos a otro, para la sección "Cerca de aquí".
export function masCercanos(museo, museos, cantidad = 3) {
  return museos
    .filter((otro) => otro.id !== museo.id)
    .map((otro) => ({ museo: otro, metros: distanciaMetros(museo, otro) }))
    .sort((a, b) => a.metros - b.metros)
    .slice(0, cantidad)
}
