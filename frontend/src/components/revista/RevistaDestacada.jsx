import { Link } from 'react-router-dom'
import { useIdioma } from '../../hooks/useIdioma'
import { rutaRevista, ultimaRevista } from '../../utils/revistas'
import TapaRevista from './TapaRevista'

// Bloque de la portada que destaca el último número de la revista.
function RevistaDestacada() {
  const { t } = useIdioma()
  const revista = ultimaRevista()
  const clave = 'rev.n' + revista.id

  return (
    <section className="rv-destacada" aria-labelledby="rvDestacadaTitulo">
      <div className="rv-destacada__texto">
        <span className="rv-pildora">{t('rev.nuevo')} · {t('rev.edicion.' + revista.edicion)}</span>
        <h2 id="rvDestacadaTitulo">{revista.titulo}</h2>
        <p className="rv-destacada__bajada">{t(clave + '.bajada')}</p>
        <div className="rv-acciones">
          <Link to={rutaRevista(revista)} className="rv-btn rv-btn--sol">
            <i className="fa-solid fa-book-open" aria-hidden="true"></i> {t('rev.leerAhora')}
          </Link>
          <Link to="/revista" className="rv-btn rv-btn--contorno-claro">{t('rev.verTodos')}</Link>
        </div>
        <p className="rv-destacada__nota">
          <i className="fa-regular fa-clock" aria-hidden="true"></i>
          {' '}
          {t('rev.notaSolo')}{revista.pdf ? ' ' + t('rev.notaPdf') : ''}
        </p>
      </div>
      <div className="rv-destacada__arte">
        <div className="rv-destacada__fantasma" aria-hidden="true">
          <strong>Nº {String(revista.numero + 1).padStart(2, '0')}</strong>
          <span>{t('rev.enPrep')}</span>
        </div>
        <div className="rv-destacada__portada"><TapaRevista revista={revista} /></div>
      </div>

      <div className="rv-sumario">
        <h3>{t('rev.dentro')}</h3>
        <ol>
          {revista.secciones.map((seccion, posicion) => (
            <li key={seccion}>
              <span className="rv-sumario__n" aria-hidden="true">{String(posicion + 1).padStart(2, '0')}</span>
              <strong>{t(clave + '.' + seccion + '.t')}</strong>
              <span>{t(clave + '.' + seccion + '.d')}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="rv-aviso">
        <p>{t('rev.avisoTexto')}</p>
        <a href="#boletin" className="rv-btn rv-btn--sol">{t('rev.irAlBoletin')}</a>
      </div>
    </section>
  )
}

export default RevistaDestacada
