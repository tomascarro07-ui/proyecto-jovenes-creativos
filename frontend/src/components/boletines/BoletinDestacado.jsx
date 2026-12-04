import { Link } from 'react-router-dom'
import { useBoletines } from '../../hooks/useBoletines'
import { useIdioma } from '../../hooks/useIdioma'
import { rutaBoletin } from '../../utils/boletines'
import TapaBoletin from './TapaBoletin'

// Bloque de la portada que destaca el último número del boletín. Si todavía no hay ninguno publicado
// (o el servidor no responde), no se muestra nada.
function BoletinDestacado() {
  const { t } = useIdioma()
  const { ultimo: boletin } = useBoletines()
  if (!boletin) return null

  return (
    <section className="rv-destacada" aria-labelledby="rvDestacadaTitulo">
      <div className="rv-destacada__texto">
        <span className="rv-pildora">{[t('boletines.nuevo'), boletin.edicion].filter(Boolean).join(' · ')}</span>
        <h2 id="rvDestacadaTitulo">{boletin.titulo}</h2>
        {boletin.descripcion && <p className="rv-destacada__bajada">{boletin.descripcion}</p>}
        <div className="rv-acciones">
          <Link to={rutaBoletin(boletin)} className="rv-btn rv-btn--sol">
            <i className="fa-solid fa-book-open" aria-hidden="true"></i> {t('boletines.leerAhora')}
          </Link>
          <Link to="/boletines" className="rv-btn rv-btn--contorno-claro">{t('boletines.verTodos')}</Link>
        </div>
        <p className="rv-destacada__nota">
          <i className="fa-regular fa-clock" aria-hidden="true"></i>
          {' '}
          {t('boletines.notaSolo')}{boletin.archivo ? ' ' + t('boletines.notaPdf') : ''}
        </p>
      </div>
      <div className="rv-destacada__arte">
        <div className="rv-destacada__fantasma" aria-hidden="true">
          <strong>Nº {String(boletin.numero + 1).padStart(2, '0')}</strong>
          <span>{t('boletines.enPrep')}</span>
        </div>
        <div className="rv-destacada__portada"><TapaBoletin boletin={boletin} /></div>
      </div>

      {boletin.secciones.length > 0 && (
        <div className="rv-sumario">
          <h3>{t('boletines.dentro')}</h3>
          <ol>
            {boletin.secciones.map((seccion, posicion) => (
              <li key={posicion}>
                <span className="rv-sumario__n" aria-hidden="true">{String(posicion + 1).padStart(2, '0')}</span>
                <strong>{seccion.titulo}</strong>
                {seccion.texto && <span>{seccion.texto}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className="rv-aviso">
        <p>{t('boletines.avisoTexto')}</p>
        <a href="#boletin" className="rv-btn rv-btn--sol">{t('boletines.irASuscripcion')}</a>
      </div>
    </section>
  )
}

export default BoletinDestacado
