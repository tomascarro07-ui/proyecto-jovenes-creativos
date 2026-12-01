import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useCarga } from '../hooks/useCarga'
import { useIdioma } from '../hooks/useIdioma'
import { useVisitados } from '../hooks/useVisitados'
import FiltrosMapa from '../components/mapa/FiltrosMapa'
import RutasMapa from '../components/mapa/RutasMapa'
import SugerenciaMapa from '../components/mapa/SugerenciaMapa'
import FichaMapa from '../components/mapa/FichaMapa'
import {
  ACTIVIDADES, CENTRO_COLONIA, LIMITES_COLONIA, capaBase, capaCalles, porFecha,
} from '../utils/leaflet'
import { agruparPuntos, construirRutas, diaActual, distanciaMetros, masCercanos, sugerirMuseo } from '../utils/mapa'
import '../css/mapa.css'

const TIPOS = Object.keys(ACTIVIDADES)

function Mapa() {
  const { t } = useIdioma()
  const { datos: puntos, cargando, error } = useCarga(() => api.mapa(), [])
  const [parametros] = useSearchParams()
  const foco = parametros.get('foco')
  const { visitados, alternar: alternarVisitado } = useVisitados()
  const [dia] = useState(diaActual)

  const [tiposActivos, setTiposActivos] = useState(() => new Set(TIPOS))
  const [finalizadasManual, setFinalizadasManual] = useState(null)
  const [nombresDeCalles, setNombresDeCalles] = useState(false)
  const [claveManual, setClaveManual] = useState(undefined)
  const [rutaId, setRutaId] = useState(null)

  const zonaMapaRef = useRef(null)
  const contenedorRef = useRef(null)
  const mapaRef = useRef(null)
  const capasRef = useRef({ marcadores: null, ruta: null, calles: null })
  const marcadoresRef = useRef(new Map())
  const encuadrado = useRef(false)

  const lista = useMemo(() => puntos || [], [puntos])
  const museos = useMemo(() => lista.filter((punto) => punto.tipo === 'museo'), [lista])
  const puntoFoco = useMemo(() => {
    if (!foco) return null
    const [tipo, id] = foco.split(':')
    return lista.find((punto) => punto.tipo === tipo && punto.id === id) || null
  }, [foco, lista])

  let finalizadas = Boolean(puntoFoco && puntoFoco.finalizada)
  if (finalizadasManual !== null && finalizadasManual !== undefined) finalizadas = finalizadasManual

  const visibles = useMemo(
    () => lista.filter((punto) => tiposActivos.has(punto.tipo) && (finalizadas || !punto.finalizada)),
    [lista, tiposActivos, finalizadas],
  )
  const grupos = useMemo(() => agruparPuntos(visibles), [visibles])

  const claveFoco = useMemo(() => {
    if (!puntoFoco) return null
    const grupoDelFoco = grupos.find((grupo) => grupo.items.includes(puntoFoco))
    return grupoDelFoco ? grupoDelFoco.clave : null
  }, [puntoFoco, grupos])
  const claveAbierta = claveManual === undefined ? claveFoco : claveManual
  const grupoAbierto = grupos.find((grupo) => grupo.clave === claveAbierta) || null
  const museoAbierto = grupoAbierto ? grupoAbierto.items.find((punto) => punto.tipo === 'museo') || null : null

  const rutas = useMemo(() => construirRutas(museos), [museos])
  const rutaActiva = rutas.find((ruta) => ruta.id === rutaId) || null
  const sugerencia = useMemo(() => sugerirMuseo(museos, visitados, dia), [museos, visitados, dia])
  const cantidadVisitados = museos.filter((museo) => visitados.has(museo.id)).length
  const porcentaje = museos.length ? Math.round((cantidadVisitados / museos.length) * 100) : 0

  const conteos = {}
  TIPOS.forEach((tipo) => {
    conteos[tipo] = lista.filter((punto) => punto.tipo === tipo && (finalizadas || !punto.finalizada)).length
  })

  function actividadesDelMuseo(idMuseo) {
    return lista
      .filter((punto) => punto.museoId === idMuseo && punto.tipo !== 'museo' && (finalizadas || !punto.finalizada))
      .sort(porFecha)
  }

  function mostrarMuseos() {
    setTiposActivos((actuales) => (actuales.has('museo') ? actuales : new Set(actuales).add('museo')))
  }

  // En el celular el mapa queda arriba de las rutas: lo traemos a la vista al elegir algo de abajo.
  function traerMapaALaVista() {
    const zona = zonaMapaRef.current
    if (!zona || !window.matchMedia('(max-width: 900px)').matches) return
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    zona.scrollIntoView({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'start' })
  }

  function enfocarMuseo(id) {
    const museo = museos.find((candidato) => candidato.id === id)
    const mapa = mapaRef.current
    if (!museo || !mapa) return
    mostrarMuseos()
    setClaveManual('m:' + id)
    mapa.flyTo([museo.lat, museo.lng], Math.max(mapa.getZoom(), 17), { duration: 0.8 })
    traerMapaALaVista()
  }

  function elegirRuta(id) {
    setClaveManual(null)
    mostrarMuseos()
    setRutaId((actual) => (actual === id ? null : id))
    traerMapaALaVista()
  }

  function alternarTipo(tipo) {
    setClaveManual(null)
    setTiposActivos((actuales) => {
      const nuevos = new Set(actuales)
      if (nuevos.has(tipo)) nuevos.delete(tipo)
      else nuevos.add(tipo)
      return nuevos
    })
  }

  useEffect(() => {
    const L = window.L
    const mapa = L.map(contenedorRef.current, {
      center: CENTRO_COLONIA, zoom: 15, minZoom: 12, maxZoom: 19, maxBounds: LIMITES_COLONIA, maxBoundsViscosity: 0.9,
    })
    capaBase().addTo(mapa)
    capasRef.current = { marcadores: L.layerGroup().addTo(mapa), ruta: L.layerGroup().addTo(mapa), calles: capaCalles() }
    mapa.on('click', () => setClaveManual(null))
    mapaRef.current = mapa
    // El mapa ocupa lo que le deja la página: si cambia de tamaño (pantalla, rotación) hay que avisarle a Leaflet.
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => mapa.invalidateSize())
    if (observador) observador.observe(contenedorRef.current)
    return () => {
      if (observador) observador.disconnect()
      mapa.remove()
      mapaRef.current = null
      encuadrado.current = false
    }
  }, [])

  useEffect(() => {
    const mapa = mapaRef.current
    const { calles } = capasRef.current
    if (!mapa || !calles) return
    if (nombresDeCalles) calles.addTo(mapa)
    else mapa.removeLayer(calles)
  }, [nombresDeCalles])

  useEffect(() => {
    const L = window.L
    const { marcadores } = capasRef.current
    if (!marcadores) return
    marcadores.clearLayers()
    marcadoresRef.current = new Map()
    grupos.forEach(({ clave, items }) => {
      const museo = items.find((punto) => punto.tipo === 'museo')
      const rep = museo || items[0]
      let insignia = 0
      if (museo) {
        const actividadesDelMuseo = lista.filter((punto) => punto.museoId === museo.id && punto.tipo !== 'museo' && (finalizadas || !punto.finalizada))
        insignia = actividadesDelMuseo.length
      } else if (items.length > 1) {
        insignia = items.length
      }
      let tituloDelPin = rep.titulo
      if (museo) tituloDelPin = museo.titulo
      else if (items.length > 1) tituloDelPin = t('mapa.propsLugar', { n: items.length })
      const visitado = Boolean(museo && visitados.has(museo.id))
      const marcador = L.marker([rep.lat, rep.lng], {
        icon: L.divIcon({
          className: 'mx-pin-wrap',
          html: `<div class="mx-pin mx-t--${rep.tipo}"><i class="fa-solid ${ACTIVIDADES[rep.tipo].icono}" aria-hidden="true"></i>${insignia > 0 ? `<span class="mx-pin__n">${insignia}</span>` : ''}${visitado ? '<span class="mx-pin__ok"><i class="fa-solid fa-check" aria-hidden="true"></i></span>' : ''}</div>`,
          iconSize: [42, 42],
          iconAnchor: [21, 21],
        }),
        title: tituloDelPin,
        riseOnHover: true,
      })
      marcador.on('click', (evento) => {
        L.DomEvent.stopPropagation(evento)
        setClaveManual(clave)
        mapaRef.current.panTo(marcador.getLatLng(), { animate: true, duration: 0.5 })
      })
      marcador.addTo(marcadores)
      marcadoresRef.current.set(clave, marcador)
    })
  }, [grupos, lista, finalizadas, t, visitados])

  useEffect(() => {
    marcadoresRef.current.forEach((marcador, clave) => {
      const elegido = clave === claveAbierta
      const el = marcador.getElement()
      if (el) el.querySelector('.mx-pin').classList.toggle('mx-pin--sel', elegido)
      marcador.setZIndexOffset(elegido ? 1000 : 0)
    })
  }, [claveAbierta, grupos, lista, finalizadas, t, visitados])

  useEffect(() => {
    const L = window.L
    const mapa = mapaRef.current
    const { ruta } = capasRef.current
    if (!mapa || !ruta) return
    ruta.clearLayers()
    if (!rutaActiva) return
    const trazo = rutaActiva.paradas.map((parada) => [parada.lat, parada.lng])
    L.polyline(trazo, { color: '#ffffff', weight: 10, opacity: 0.92, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(ruta)
    L.polyline(trazo, {
      color: rutaActiva.color, weight: 5, lineCap: 'round', lineJoin: 'round', dashArray: '9 9', className: 'mx-ruta', interactive: false,
    }).addTo(ruta)
    rutaActiva.paradas.forEach((parada, i) => {
      const numero = L.marker([parada.lat, parada.lng], {
        icon: L.divIcon({
          className: 'mx-parada-wrap',
          html: `<span class="mx-parada" style="--mx-ruta:${rutaActiva.color}">${i + 1}</span>`,
          iconSize: [24, 24],
          iconAnchor: [26, 32],
        }),
        zIndexOffset: 1200,
        keyboard: false,
        title: parada.titulo,
      })
      numero.on('click', (evento) => {
        L.DomEvent.stopPropagation(evento)
        setClaveManual('m:' + parada.id)
      })
      numero.addTo(ruta)
    })
    mapa.fitBounds(trazo, { padding: [90, 90], maxZoom: 18 })
  }, [rutaActiva])

  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || encuadrado.current || !lista.length) return
    encuadrado.current = true
    if (puntoFoco) {
      mapa.setView([puntoFoco.lat, puntoFoco.lng], 17)
    } else {
      // Encuadramos el casco histórico, donde está casi todo. Si un punto queda lejos (a más de 1,2 km del centro)
      // no alejamos todo el mapa por él: se llega a ese punto moviendo el mapa o desde la lista de rutas.
      const centro = { lat: CENTRO_COLONIA[0], lng: CENTRO_COLONIA[1] }
      const cerca = visibles.filter((punto) => distanciaMetros(centro, punto) <= 1200)
      const coords = (cerca.length >= 3 ? cerca : visibles).map((punto) => [punto.lat, punto.lng])
      if (coords.length) mapa.fitBounds(coords, { padding: [60, 60], maxZoom: 17 })
    }
  }, [lista, puntoFoco, visibles])

  useEffect(() => {
    const alTeclear = (evento) => {
      if (evento.key === 'Escape') setClaveManual(null)
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [])

  return (
    <main id="contenido" className="mx-main">
      <header className="mx-hero">
        <div className="mx-hero__texto">
          <p className="mx-hero__eyebrow">{t('nav.mapa')}</p>
          <h1>{t('mx.titulo')}</h1>
          <p>{t('mapa.hero')}</p>
        </div>
        {museos.length > 0 && (
          <div className="mx-progreso">
            <p className="mx-progreso__texto">{t('mx.progreso', { n: cantidadVisitados, total: museos.length })}</p>
            <div className="mx-progreso__barra" role="progressbar" aria-label={t('mx.progreso', { n: cantidadVisitados, total: museos.length })} aria-valuemin={0} aria-valuemax={museos.length} aria-valuenow={cantidadVisitados}>
              <span style={{ width: porcentaje + '%' }}></span>
            </div>
            <small>{t('mx.progresoNota')}</small>
          </div>
        )}
      </header>

      <div className="mx-layout">
        <FiltrosMapa
          tipos={TIPOS}
          activos={tiposActivos}
          conteos={conteos}
          onTipo={alternarTipo}
          finalizadas={finalizadas}
          onFinalizadas={(valor) => { setClaveManual(null); setFinalizadasManual(valor) }}
          calles={nombresDeCalles}
          onCalles={setNombresDeCalles}
        />
        <div className="mx-extras">
          <RutasMapa rutas={rutas} activa={rutaActiva} onElegir={elegirRuta} onParada={enfocarMuseo} />
          {museos.length > 0 && <SugerenciaMapa museo={sugerencia} onVer={enfocarMuseo} />}
        </div>
        <div className="mx-mapa" ref={zonaMapaRef}>
          <div id="mapaCultural" className="mx-mapa__lienzo" ref={contenedorRef} role="application" aria-label={t('mapa.aria')}></div>
          {error && <p className="mx-error" role="alert">{t('api.errorServidor')}</p>}
          <aside className="mx-ficha" id="mapaTarjeta" hidden={!grupoAbierto} aria-live="polite">
            {grupoAbierto && (
              <FichaMapa
                key={grupoAbierto.clave}
                grupo={grupoAbierto}
                actividades={museoAbierto ? actividadesDelMuseo(museoAbierto.id) : []}
                cercanos={museoAbierto ? masCercanos(museoAbierto, museos) : []}
                visitado={Boolean(museoAbierto) && visitados.has(museoAbierto.id)}
                onVisitado={() => museoAbierto && alternarVisitado(museoAbierto.id)}
                onEnfocar={enfocarMuseo}
                onCerrar={() => setClaveManual(null)}
              />
            )}
          </aside>
          <div className="mx-vacio" id="mapaVacio" hidden={cargando || Boolean(error) || visibles.length > 0}>
            <i className="fa-regular fa-map" aria-hidden="true"></i>
            <p>{t('mapa.vacio')}</p>
          </div>
        </div>
      </div>
    </main>
  )
}

export default Mapa
