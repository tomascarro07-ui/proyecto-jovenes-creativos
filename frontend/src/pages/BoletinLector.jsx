import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import CargandoPagina from '../components/CargandoPagina'
import { useCarga } from '../hooks/useCarga'
import { useIdioma } from '../hooks/useIdioma'
import { armarVistas, aspectoDe, idDeNumero, limitarPagina, rutaBoletin, totalPaginas, urlPagina, vistaDePagina } from '../utils/boletines'
import '../css/boletines.css'

// En pantallas anchas se muestran dos páginas enfrentadas, como en el boletín impreso; en las angostas, una sola.
const CONSULTA_DOBLE = '(min-width: 900px)'
const suscribirAncho = (avisar) => {
  const consulta = window.matchMedia(CONSULTA_DOBLE)
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}
const leerAncho = () => window.matchMedia(CONSULTA_DOBLE).matches
const sinPantalla = () => false

const ZOOMS = [1, 1.15, 1.3]
const DISTANCIA_DESLIZAR = 50

function Hoja({ boletin, numero, prioridad }) {
  const { t } = useIdioma()
  const [fallo, setFallo] = useState(false)
  if (fallo) {
    return (
      <div className="rv-hoja rv-hoja--muestra">
        <strong>{t('boletines.pagMuestra', { n: numero })}</strong>
        <small>{t('boletines.sinImagen')}</small>
      </div>
    )
  }
  return (
    <img
      className="rv-hoja"
      src={urlPagina(boletin, numero)}
      alt={t('boletines.alt', { n: numero, num: idDeNumero(boletin), titulo: boletin.titulo })}
      onError={() => setFallo(true)}
      decoding="async"
      loading={prioridad ? 'eager' : 'lazy'}
      draggable="false"
    />
  )
}

function Lector({ boletin }) {
  const { t } = useIdioma()
  const [parametros, setParametros] = useSearchParams()
  const dosPaginas = useSyncExternalStore(suscribirAncho, leerAncho, sinPantalla)
  const [zoom, setZoom] = useState(0)
  const [compartirAbierto, setCompartirAbierto] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [pantallaCompleta, setPantallaCompleta] = useState(false)
  const contenedorRef = useRef(null)
  const campoEnlaceRef = useRef(null)
  const inicioToque = useRef(null)

  const total = totalPaginas(boletin)
  const vistas = useMemo(() => armarVistas(total, dosPaginas), [total, dosPaginas])
  const pedida = limitarPagina(parametros.get('pagina'), total)
  const indiceVista = vistaDePagina(vistas, pedida)
  const vista = vistas[indiceVista]
  const pagina = vista[0]
  const hayAnterior = indiceVista > 0
  const haySiguiente = indiceVista < vistas.length - 1
  const etiqueta = vista.length === 2
    ? t('boletines.paginas2', { a: vista[0], b: vista[1], total })
    : t('boletines.pagina1', { n: vista[0], total })
  const enlace = window.location.origin + rutaBoletin(boletin, pagina)
  const puedePantallaCompleta = typeof document !== 'undefined' && Boolean(document.fullscreenEnabled)

  const irAVista = useCallback((destino) => {
    const limite = Math.max(0, Math.min(vistas.length - 1, destino))
    const primera = vistas[limite][0]
    setParametros(primera === 1 ? {} : { pagina: String(primera) }, { replace: true })
    setCopiado(false)
  }, [vistas, setParametros])

  useEffect(() => {
    function alTeclear(evento) {
      if (evento.defaultPrevented || evento.altKey || evento.ctrlKey || evento.metaKey) return
      const destino = evento.target
      if (destino && (destino.tagName === 'INPUT' || destino.tagName === 'TEXTAREA' || destino.isContentEditable)) return
      if (evento.key === 'ArrowRight') irAVista(indiceVista + 1)
      else if (evento.key === 'ArrowLeft') irAVista(indiceVista - 1)
      else if (evento.key === 'Home') irAVista(0)
      else if (evento.key === 'End') irAVista(vistas.length - 1)
      else if (evento.key === 'Escape') setCompartirAbierto(false)
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [indiceVista, irAVista, vistas.length])

  // Va dejando listas las páginas de al lado para que el cambio sea instantáneo.
  useEffect(() => {
    const vecinas = [vistas[indiceVista + 1], vistas[indiceVista - 1]].filter(Boolean).flat()
    vecinas.forEach((numero) => {
      const imagen = new Image()
      imagen.src = urlPagina(boletin, numero)
    })
  }, [boletin, vistas, indiceVista])

  useEffect(() => {
    const alCambiar = () => setPantallaCompleta(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', alCambiar)
    return () => document.removeEventListener('fullscreenchange', alCambiar)
  }, [])

  useEffect(() => {
    if (!copiado) return undefined
    const temporizador = setTimeout(() => setCopiado(false), 2600)
    return () => clearTimeout(temporizador)
  }, [copiado])

  function alternarPantallaCompleta() {
    try {
      const promesa = document.fullscreenElement ? document.exitFullscreen() : contenedorRef.current.requestFullscreen()
      if (promesa && promesa.catch) promesa.catch(() => {})
    } catch {
    }
  }

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
    } catch {
      if (campoEnlaceRef.current) campoEnlaceRef.current.select()
    }
  }

  function alEmpezarToque(evento) {
    const toque = evento.touches[0]
    inicioToque.current = zoom === 0 && toque ? { x: toque.clientX, y: toque.clientY } : null
  }

  function alTerminarToque(evento) {
    const inicio = inicioToque.current
    const toque = evento.changedTouches[0]
    inicioToque.current = null
    if (!inicio || !toque) return
    const dx = toque.clientX - inicio.x
    const dy = toque.clientY - inicio.y
    if (Math.abs(dx) < DISTANCIA_DESLIZAR || Math.abs(dx) < Math.abs(dy) * 1.5) return
    irAVista(indiceVista + (dx < 0 ? 1 : -1))
  }

  const aspecto = aspectoDe(boletin)
  const estilo = {
    '--rv-asp-w': aspecto[0],
    '--rv-asp-h': aspecto[1],
    '--rv-zoom': ZOOMS[zoom],
    '--rv-reparto': dosPaginas ? 2 : 1,
  }

  return (
    <main id="contenido" className={`rv-lector${pantallaCompleta ? ' rv-lector--completa' : ''}`} ref={contenedorRef} style={estilo}>
      <header className="rv-barra">
        <div className="rv-barra__izq">
          <Link className="rv-barra__volver" to="/boletines"><i className="fa-solid fa-chevron-left" aria-hidden="true"></i> {t('nav.boletin')}</Link>
          <div className="rv-barra__titulo">
            <h1>{boletin.titulo}</h1>
            <span>{t('boletines.insignia', { n: idDeNumero(boletin) })} · {etiqueta}</span>
          </div>
        </div>
        <div className="rv-barra__herramientas" role="toolbar" aria-label={t('boletines.herramientas')}>
          <button type="button" className="rv-herr rv-herr--icono" aria-label={t('boletines.zoomMenos')} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
            <i className="fa-solid fa-magnifying-glass-minus" aria-hidden="true"></i>
          </button>
          <span className="rv-zoom" aria-hidden="true">{Math.round(ZOOMS[zoom] * 100)} %</span>
          <button type="button" className="rv-herr rv-herr--icono" aria-label={t('boletines.zoomMas')} disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}>
            <i className="fa-solid fa-magnifying-glass-plus" aria-hidden="true"></i>
          </button>
          {puedePantallaCompleta && (
            <button type="button" className="rv-herr rv-herr--icono" aria-pressed={pantallaCompleta} aria-label={pantallaCompleta ? t('boletines.salirPantalla') : t('boletines.pantallaCompleta')} onClick={alternarPantallaCompleta}>
              <i className={`fa-solid ${pantallaCompleta ? 'fa-compress' : 'fa-expand'}`} aria-hidden="true"></i>
            </button>
          )}
          <button type="button" className="rv-herr" aria-expanded={compartirAbierto} onClick={() => setCompartirAbierto(!compartirAbierto)}>
            <i className="fa-solid fa-share-nodes" aria-hidden="true"></i><span>{t('boletines.compartir')}</span>
          </button>
          {boletin.archivo && (
            <a className="rv-herr rv-herr--contorno" href={boletin.archivo} download>
              <i className="fa-solid fa-download" aria-hidden="true"></i><span>{t('boletines.descargarPdf')}</span><small>{t('boletines.opcional')}</small>
            </a>
          )}
        </div>
      </header>

      <div className="rv-escenario" onTouchStart={alEmpezarToque} onTouchEnd={alTerminarToque}>
        <button type="button" className="rv-flecha" aria-label={t('boletines.anterior')} disabled={!hayAnterior} onClick={() => irAVista(indiceVista - 1)}>
          <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
        </button>
        <div className="rv-pliego">
          <div className="rv-libro" key={vista.join('-')}>
            {vista.map((numero) => <Hoja key={numero} boletin={boletin} numero={numero} prioridad />)}
          </div>
        </div>
        <button type="button" className="rv-flecha" aria-label={t('boletines.siguiente')} disabled={!haySiguiente} onClick={() => irAVista(indiceVista + 1)}>
          <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
      <p className="rv-ayuda">{t('boletines.ayuda')}</p>
      <p className="visually-hidden" aria-live="polite">{etiqueta}</p>

      {compartirAbierto && (
        <div className="rv-panel rv-panel--compartir" role="group" aria-label={t('boletines.compartirPagina')}>
          <div className="rv-panel__cab">
            <strong>{t('boletines.compartirPagina')}</strong>
            <button type="button" className="rv-herr rv-herr--icono" aria-label={t('modal.cerrar')} onClick={() => setCompartirAbierto(false)}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
          </div>
          <div className="rv-compartir__fila">
            <label className="visually-hidden" htmlFor="rvEnlace">{t('boletines.enlace')}</label>
            <input id="rvEnlace" ref={campoEnlaceRef} readOnly value={enlace} onFocus={(evento) => evento.target.select()} />
            <button type="button" className="rv-btn rv-btn--verde" onClick={copiarEnlace}>{t('boletines.copiar')}</button>
          </div>
          <p className="rv-compartir__nota" role="status">{copiado ? t('boletines.copiado') : t('boletines.compartirNota')}</p>
        </div>
      )}

      <nav className="rv-miniaturas" aria-label={t('boletines.irAPagina')}>
        {vistas.map((grupo, posicion) => {
          const actual = posicion === indiceVista
          const etiquetaCorta = grupo.length === 2 ? `${grupo[0]}–${grupo[1]}` : String(grupo[0])
          const aria = grupo.length === 2 ? t('boletines.irA2', { a: grupo[0], b: grupo[1] }) : t('boletines.irA1', { n: grupo[0] })
          return (
            <button type="button" key={grupo.join('-')} className={`rv-mini${actual ? ' is-actual' : ''}`} aria-label={aria} aria-current={actual ? 'page' : undefined} onClick={() => irAVista(posicion)}>
              {etiquetaCorta}
            </button>
          )
        })}
      </nav>
    </main>
  )
}

function BoletinLector() {
  const { t } = useIdioma()
  const { numero } = useParams()
  const { datos: boletin, cargando, error } = useCarga(() => api.numeroBoletin(numero), [numero])

  if (cargando) return <CargandoPagina />
  if (error && error.status === 404) {
    return (
      <main id="contenido" className="rv-main">
        <p className="admin-vacio" role="alert">{t('boletines.noEncontrado')}</p>
        <p><Link to="/boletines">{t('boletines.verTodos')}</Link></p>
      </main>
    )
  }
  if (error || !boletin) return <main id="contenido" className="rv-main"><p className="admin-vacio" role="alert">{t('api.errorServidor')}</p></main>
  return <Lector key={boletin.id} boletin={boletin} />
}

export default BoletinLector
