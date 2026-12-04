import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useIdioma } from '../hooks/useIdioma'
import { armarVistas, buscarRevista, limitarPagina, rutaRevista, urlPagina, vistaDePagina } from '../utils/revistas'
import '../css/revista.css'

// En pantallas anchas se muestran dos páginas enfrentadas, como en la revista impresa; en las angostas, una sola.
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

function Hoja({ revista, numero, prioridad }) {
  const { t } = useIdioma()
  const [fallo, setFallo] = useState(false)
  if (fallo) {
    return (
      <div className="rv-hoja rv-hoja--muestra">
        <strong>{t('rev.pagMuestra', { n: numero })}</strong>
        <small>{t('rev.sinImagen')}</small>
      </div>
    )
  }
  return (
    <img
      className="rv-hoja"
      src={urlPagina(revista, numero)}
      alt={t('rev.alt', { n: numero, num: revista.id, titulo: revista.titulo })}
      onError={() => setFallo(true)}
      decoding="async"
      loading={prioridad ? 'eager' : 'lazy'}
      draggable="false"
    />
  )
}

function Lector({ revista }) {
  const { t } = useIdioma()
  const [parametros, setParametros] = useSearchParams()
  const dosPaginas = useSyncExternalStore(suscribirAncho, leerAncho, sinPantalla)
  const [zoom, setZoom] = useState(0)
  const [indiceAbierto, setIndiceAbierto] = useState(false)
  const [compartirAbierto, setCompartirAbierto] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [pantallaCompleta, setPantallaCompleta] = useState(false)
  const contenedorRef = useRef(null)
  const campoEnlaceRef = useRef(null)
  const primerItemRef = useRef(null)
  const inicioToque = useRef(null)

  const total = revista.paginas
  const vistas = useMemo(() => armarVistas(total, dosPaginas), [total, dosPaginas])
  const pedida = limitarPagina(parametros.get('pagina'), total)
  const indiceVista = vistaDePagina(vistas, pedida)
  const vista = vistas[indiceVista]
  const pagina = vista[0]
  const hayAnterior = indiceVista > 0
  const haySiguiente = indiceVista < vistas.length - 1
  const etiqueta = vista.length === 2
    ? t('rev.paginas2', { a: vista[0], b: vista[1], total })
    : t('rev.pagina1', { n: vista[0], total })
  const enlace = window.location.origin + rutaRevista(revista, pagina)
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
      else if (evento.key === 'Escape') {
        setIndiceAbierto(false)
        setCompartirAbierto(false)
      }
    }
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [indiceVista, irAVista, vistas.length])

  // Va dejando listas las páginas de al lado para que el cambio sea instantáneo.
  useEffect(() => {
    const vecinas = [vistas[indiceVista + 1], vistas[indiceVista - 1]].filter(Boolean).flat()
    vecinas.forEach((numero) => {
      const imagen = new Image()
      imagen.src = urlPagina(revista, numero)
    })
  }, [revista, vistas, indiceVista])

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

  useEffect(() => {
    if (indiceAbierto && primerItemRef.current) primerItemRef.current.focus()
  }, [indiceAbierto])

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

  const estilo = {
    '--rv-asp-w': revista.aspecto[0],
    '--rv-asp-h': revista.aspecto[1],
    '--rv-zoom': ZOOMS[zoom],
    '--rv-reparto': dosPaginas ? 2 : 1,
  }

  return (
    <main id="contenido" className={`rv-lector${pantallaCompleta ? ' rv-lector--completa' : ''}`} ref={contenedorRef} style={estilo}>
      <header className="rv-barra">
        <div className="rv-barra__izq">
          <Link className="rv-barra__volver" to="/revista"><i className="fa-solid fa-chevron-left" aria-hidden="true"></i> {t('nav.revista')}</Link>
          <div className="rv-barra__titulo">
            <h1>{revista.titulo}</h1>
            <span>{t('rev.insignia', { n: revista.id })} · {etiqueta}</span>
          </div>
        </div>
        <div className="rv-barra__herramientas" role="toolbar" aria-label={t('rev.herramientas')}>
          {revista.indice.length > 0 && (
            <button type="button" className="rv-herr" aria-expanded={indiceAbierto} onClick={() => { setIndiceAbierto(!indiceAbierto); setCompartirAbierto(false) }}>
              <i className="fa-solid fa-list" aria-hidden="true"></i><span>{t('rev.indice')}</span>
            </button>
          )}
          <button type="button" className="rv-herr rv-herr--icono" aria-label={t('rev.zoomMenos')} disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}>
            <i className="fa-solid fa-magnifying-glass-minus" aria-hidden="true"></i>
          </button>
          <span className="rv-zoom" aria-hidden="true">{Math.round(ZOOMS[zoom] * 100)} %</span>
          <button type="button" className="rv-herr rv-herr--icono" aria-label={t('rev.zoomMas')} disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}>
            <i className="fa-solid fa-magnifying-glass-plus" aria-hidden="true"></i>
          </button>
          {puedePantallaCompleta && (
            <button type="button" className="rv-herr rv-herr--icono" aria-pressed={pantallaCompleta} aria-label={pantallaCompleta ? t('rev.salirPantalla') : t('rev.pantallaCompleta')} onClick={alternarPantallaCompleta}>
              <i className={`fa-solid ${pantallaCompleta ? 'fa-compress' : 'fa-expand'}`} aria-hidden="true"></i>
            </button>
          )}
          <button type="button" className="rv-herr" aria-expanded={compartirAbierto} onClick={() => { setCompartirAbierto(!compartirAbierto); setIndiceAbierto(false) }}>
            <i className="fa-solid fa-share-nodes" aria-hidden="true"></i><span>{t('rev.compartir')}</span>
          </button>
          {revista.pdf && (
            <a className="rv-herr rv-herr--contorno" href={revista.pdf} download>
              <i className="fa-solid fa-download" aria-hidden="true"></i><span>{t('rev.descargarPdf')}</span><small>{t('rev.opcional')}</small>
            </a>
          )}
        </div>
      </header>

      <div className="rv-escenario" onTouchStart={alEmpezarToque} onTouchEnd={alTerminarToque}>
        <button type="button" className="rv-flecha" aria-label={t('rev.anterior')} disabled={!hayAnterior} onClick={() => irAVista(indiceVista - 1)}>
          <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
        </button>
        <div className="rv-pliego">
          <div className="rv-libro" key={vista.join('-')}>
            {vista.map((numero) => <Hoja key={numero} revista={revista} numero={numero} prioridad />)}
          </div>
        </div>
        <button type="button" className="rv-flecha" aria-label={t('rev.siguiente')} disabled={!haySiguiente} onClick={() => irAVista(indiceVista + 1)}>
          <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
      <p className="rv-ayuda">{t('rev.ayuda')}</p>
      <p className="visually-hidden" aria-live="polite">{etiqueta}</p>

      {indiceAbierto && (
        <nav className="rv-panel rv-panel--indice" aria-label={t('rev.indiceDelNumero')}>
          <div className="rv-panel__cab">
            <strong>{t('rev.indice')}</strong>
            <button type="button" className="rv-herr rv-herr--icono" aria-label={t('modal.cerrar')} onClick={() => setIndiceAbierto(false)}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
          </div>
          <ul>
            {revista.indice.map((entrada, posicion) => (
              <li key={entrada.clave}>
                <button
                  type="button"
                  ref={posicion === 0 ? primerItemRef : undefined}
                  onClick={() => { irAVista(vistaDePagina(vistas, entrada.pagina)); setIndiceAbierto(false) }}
                >
                  <span>{t(entrada.clave)}</span><span>{t('rev.pAbrev', { n: entrada.pagina })}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {compartirAbierto && (
        <div className="rv-panel rv-panel--compartir" role="group" aria-label={t('rev.compartirPagina')}>
          <div className="rv-panel__cab">
            <strong>{t('rev.compartirPagina')}</strong>
            <button type="button" className="rv-herr rv-herr--icono" aria-label={t('modal.cerrar')} onClick={() => setCompartirAbierto(false)}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
          </div>
          <div className="rv-compartir__fila">
            <label className="visually-hidden" htmlFor="rvEnlace">{t('rev.enlace')}</label>
            <input id="rvEnlace" ref={campoEnlaceRef} readOnly value={enlace} onFocus={(evento) => evento.target.select()} />
            <button type="button" className="rv-btn rv-btn--verde" onClick={copiarEnlace}>{t('rev.copiar')}</button>
          </div>
          <p className="rv-compartir__nota" role="status">{copiado ? t('rev.copiado') : t('rev.compartirNota')}</p>
        </div>
      )}

      <nav className="rv-miniaturas" aria-label={t('rev.irAPagina')}>
        {vistas.map((grupo, posicion) => {
          const actual = posicion === indiceVista
          const etiquetaCorta = grupo.length === 2 ? `${grupo[0]}–${grupo[1]}` : String(grupo[0])
          const aria = grupo.length === 2 ? t('rev.irA2', { a: grupo[0], b: grupo[1] }) : t('rev.irA1', { n: grupo[0] })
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

function RevistaLector() {
  const { numero } = useParams()
  const revista = buscarRevista(numero)
  if (!revista) return <Navigate to="/revista" replace />
  return <Lector key={revista.id} revista={revista} />
}

export default RevistaLector
