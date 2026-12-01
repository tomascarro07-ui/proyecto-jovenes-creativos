import { useIdioma } from '../../hooks/useIdioma'
import { minutosAPie, redondearDiez } from '../../utils/mapa'

function RutasMapa({ rutas, activa, onElegir, onParada }) {
  const { t } = useIdioma()
  if (!rutas.length) return null

  return (
    <section className="mx-caja" aria-labelledby="mx-titulo-rutas">
      <h2 id="mx-titulo-rutas">{t('mx.rutas')}</h2>
      <div className="mx-rutas">
        {rutas.map((ruta) => {
          const encendida = Boolean(activa) && activa.id === ruta.id
          const nombre = ruta.completa ? t('mx.rutaPaseo') : t('mx.rutaTema', { tema: ruta.tema })
          return (
            <div className="mx-ruta-item" key={ruta.id} style={{ '--mx-r': ruta.color }}>
              <button type="button" className={`mx-ruta-btn${encendida ? ' is-on' : ''}`} aria-pressed={encendida} onClick={() => onElegir(ruta.id)}>
                <span className="mx-ruta-btn__cinta" aria-hidden="true"></span>
                <span>
                  <strong>{nombre}</strong>
                  <small>{t('mx.rutaDetalle', { n: ruta.paradas.length, m: redondearDiez(ruta.metros), min: minutosAPie(ruta.metros) })}</small>
                </span>
              </button>
              {encendida && (
                <>
                  <ol className="mx-pasos">
                    {ruta.paradas.map((parada, i) => (
                      <li key={parada.id}>
                        <button type="button" className="mx-paso" aria-label={t('mx.irParada', { n: i + 1, nombre: parada.titulo })} onClick={() => onParada(parada.id)}>
                          <b aria-hidden="true">{i + 1}</b> {parada.titulo}
                        </button>
                      </li>
                    ))}
                  </ol>
                  <button type="button" className="mx-quitar" onClick={() => onElegir(ruta.id)}>{t('mx.quitarRuta')}</button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default RutasMapa
