import { Link } from 'react-router-dom'
import { useBoletines } from '../../hooks/useBoletines'
import { useIdioma } from '../../hooks/useIdioma'
import { rutaBoletin } from '../../utils/boletines'
import TapaBoletin from './TapaBoletin'

// Cuántas secciones se muestran en línea; el resto se resume como "+ N más".
const SECCIONES_VISIBLES = 4

// Banda de la portada que destaca el último número del boletín. Si todavía no hay ninguno publicado
// (o el servidor no responde), no se muestra nada.
function BoletinDestacado() {
  const { t } = useIdioma()
  const { ultimo: boletin } = useBoletines()
  if (!boletin) return null

  const secciones = boletin.secciones || []
  const restantes = secciones.length - SECCIONES_VISIBLES

  return (
    <section className="rv-destacada" aria-labelledby="rvDestacadaTitulo">
      <div className="rv-destacada__cuerpo">
        <div className="rv-destacada__portada"><TapaBoletin boletin={boletin} /></div>
        <div className="rv-destacada__texto">
          <div className="rv-destacada__meta">
            <span className="rv-pildora">{t('boletines.nuevo')} · Nº {String(boletin.numero).padStart(2, '0')}</span>
            {boletin.edicion && <span>{boletin.edicion}</span>}
          </div>
          <h2 id="rvDestacadaTitulo">{boletin.titulo}</h2>
          {boletin.descripcion && <p className="rv-destacada__bajada">{boletin.descripcion}</p>}
          <div className="rv-acciones">
            <Link to={rutaBoletin(boletin)} className="rv-btn rv-btn--sol">
              <i className="fa-solid fa-book-open" aria-hidden="true"></i> {t('boletines.leerAhora')}
            </Link>
            <Link to="/boletines" className="rv-btn rv-btn--contorno-claro">{t('boletines.verTodos')}</Link>
          </div>
        </div>
      </div>

      {secciones.length > 0 && (
        <ol className="rv-sumario">
          {secciones.slice(0, SECCIONES_VISIBLES).map((seccion, posicion) => (
            <li key={posicion} title={seccion.titulo}>
              <span className="rv-sumario__n" aria-hidden="true">{String(posicion + 1).padStart(2, '0')}</span>
              <span>{seccion.titulo}</span>
            </li>
          ))}
          {restantes > 0 && <li className="rv-sumario__mas">{t('boletines.masSecciones', { n: restantes })}</li>}
        </ol>
      )}
    </section>
  )
}

export default BoletinDestacado
