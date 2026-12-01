import { useIdioma } from '../../hooks/useIdioma'
import { ACTIVIDADES } from '../../utils/leaflet'

function FiltrosMapa({ tipos, activos, conteos, onTipo, finalizadas, onFinalizadas, calles, onCalles }) {
  const { t } = useIdioma()
  return (
    <section className="mx-caja mx-filtros" aria-labelledby="mx-titulo-filtros">
      <h2 id="mx-titulo-filtros">{t('mx.queDescubrir')}</h2>
      <div className="mx-chips" id="mapaFiltros">
        {tipos.map((tipo) => {
          const activo = activos.has(tipo)
          return (
            <button type="button" key={tipo} className={`mx-chip mx-t--${tipo}${activo ? ' is-on' : ''}`} aria-pressed={activo} onClick={() => onTipo(tipo)}>
              {ACTIVIDADES[tipo].plural} <span>{conteos[tipo]}</span>
            </button>
          )
        })}
      </div>
      <div className="mx-opciones">
        <label className="mx-switch">
          <input type="checkbox" id="optFinalizadas" checked={finalizadas} onChange={(evento) => onFinalizadas(evento.target.checked)} />
          <span>{t('mapa.finalizadas')}</span>
        </label>
        <label className="mx-switch">
          <input type="checkbox" id="optCalles" checked={calles} onChange={(evento) => onCalles(evento.target.checked)} />
          <span>{t('mapa.calles')}</span>
        </label>
      </div>
    </section>
  )
}

export default FiltrosMapa
