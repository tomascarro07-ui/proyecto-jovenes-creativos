import { Link } from 'react-router-dom'
import EtiquetaCupos from '../EtiquetaCupos'
import { useIdioma } from '../../hooks/useIdioma'
import { tt } from '../../i18n/motor'
import { ACTIVIDADES, fechaLocal, tieneImagen } from '../../utils/leaflet'
import { minutosAPie, redondearDiez } from '../../utils/mapa'

function textoFecha(punto) {
  const fecha = fechaLocal(punto.fecha)
  if (!fecha) return ''
  return fecha.toLocaleDateString(tt('fecha.locale'), { day: 'numeric', month: 'long' }) + (punto.hora ? ' · ' + punto.hora : '')
}

function Dato({ icono, children }) {
  return (
    <p className="mx-ficha__dato">
      <i className={icono} aria-hidden="true"></i>
      <span>{children}</span>
    </p>
  )
}

function ActividadDelMuseo({ punto }) {
  const tp = ACTIVIDADES[punto.tipo]
  return (
    <Link className={`mx-act mx-t--${punto.tipo}`} to={tp.url(punto.id)}>
      <span className="mx-act__icono"><i className={`fa-solid ${tp.icono}`} aria-hidden="true"></i></span>
      <span className="mx-act__info">
        <strong>{punto.titulo}</strong>
        <small>{tp.nombre}{punto.virtual ? ' · ' + tt('dato.Virtual') : ''}{punto.fecha ? ' · ' + textoFecha(punto) : ''}</small>
        <EtiquetaCupos actividad={punto} />
      </span>
      <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
    </Link>
  )
}

function Propuesta({ punto }) {
  const { t } = useIdioma()
  const tp = ACTIVIDADES[punto.tipo]
  return (
    <article className={`mx-propuesta mx-t--${punto.tipo}`}>
      <span className="mx-etiqueta"><i className={`fa-solid ${tp.icono}`} aria-hidden="true"></i> {tp.nombre}{punto.virtual ? ' · ' + tt('dato.Virtual') : ''}</span>
      {punto.imagen && <img className="mx-ficha__foto" src={punto.imagen} alt="" loading="lazy" />}
      <h3>{punto.titulo}</h3>
      <Dato icono="fa-solid fa-location-dot">{punto.lugar || ''}</Dato>
      {punto.fecha && <Dato icono="fa-regular fa-calendar">{textoFecha(punto)}</Dato>}
      {punto.horario && <Dato icono="fa-regular fa-clock">{punto.horario}</Dato>}
      <EtiquetaCupos actividad={punto} />
      <Link className="mx-btn" to={tp.url(punto.id)}>{t('mapa.verDetalle')} <i className="fa-solid fa-arrow-right" aria-hidden="true"></i></Link>
    </article>
  )
}

function CuerpoMuseo({ museo, actividades, cercanos, visitado, onVisitado, onEnfocar }) {
  const { t } = useIdioma()
  return (
    <>
      {tieneImagen(museo)
        ? <img className="mx-ficha__foto" src={museo.imagen} alt={museo.titulo} loading="lazy" />
        : <div className="mx-ficha__foto mx-ficha__foto--vacia" aria-hidden="true"><i className="fa-solid fa-landmark"></i></div>}
      <h3>{museo.titulo}</h3>
      <Dato icono="fa-solid fa-location-dot">{museo.lugar || ''}</Dato>
      {museo.horario && <Dato icono="fa-regular fa-clock">{museo.horario}</Dato>}
      {museo.descripcion && <p className="mx-ficha__desc">{museo.descripcion}</p>}
      <div className="mx-ficha__acciones">
        <Link className="mx-btn" to={ACTIVIDADES.museo.url(museo.id)}>{t('mapa.verMuseo')} <i className="fa-solid fa-arrow-right" aria-hidden="true"></i></Link>
        <button type="button" className={`mx-btn mx-btn--borde${visitado ? ' is-on' : ''}`} onClick={onVisitado}>
          <i className={`fa-${visitado ? 'solid' : 'regular'} fa-circle-check`} aria-hidden="true"></i> {visitado ? t('mx.visitado') : t('mx.marcarVisitado')}
        </button>
      </div>
      <h4 className="mx-ficha__sub">{t('md.actTitulo')} <span>{actividades.length}</span></h4>
      {actividades.length
        ? actividades.map((punto) => <ActividadDelMuseo key={punto.tipo + punto.id} punto={punto} />)
        : <p className="mx-ficha__vacio">{t('mapa.sinActs')}</p>}
      {cercanos.length > 0 && (
        <>
          <h4 className="mx-ficha__sub">{t('mx.cercaDeAqui')}</h4>
          <div className="mx-cercanos">
            {cercanos.map(({ museo: otro, metros }) => (
              <button type="button" className="mx-cerca" key={otro.id} onClick={() => onEnfocar(otro.id)}>
                <strong>{otro.titulo}</strong>
                <small>{t('mx.distancia', { m: redondearDiez(metros), min: minutosAPie(metros) })}</small>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function FichaMapa({ grupo, actividades, cercanos, visitado, onVisitado, onEnfocar, onCerrar }) {
  const { t } = useIdioma()
  const museo = grupo.items.find((punto) => punto.tipo === 'museo')
  const tipo = museo ? 'museo' : grupo.items[0].tipo

  return (
    <div className="mx-ficha__marco">
      <div className={`mx-ficha__cab mx-t--${tipo}`}>
        <span><i className={`fa-solid ${ACTIVIDADES[tipo].icono}`} aria-hidden="true"></i> {ACTIVIDADES[tipo].nombre}{museo && museo.subtitulo ? ' · ' + museo.subtitulo : ''}</span>
        <button type="button" className="mx-ficha__cerrar" aria-label={t('modal.cerrar')} onClick={onCerrar}><i className="fa-solid fa-xmark" aria-hidden="true"></i></button>
      </div>
      <div className="mx-ficha__cuerpo">
        {museo
          ? <CuerpoMuseo museo={museo} actividades={actividades} cercanos={cercanos} visitado={visitado} onVisitado={onVisitado} onEnfocar={onEnfocar} />
          : (
            <>
              {grupo.items.length > 1 && <p className="mx-ficha__grupo"><strong>{t('mapa.nProps', { n: grupo.items.length })}</strong> {t('mapa.enEsteLugar')}</p>}
              {grupo.items.map((punto) => <Propuesta key={punto.tipo + punto.id} punto={punto} />)}
            </>
          )}
      </div>
    </div>
  )
}

export default FichaMapa
