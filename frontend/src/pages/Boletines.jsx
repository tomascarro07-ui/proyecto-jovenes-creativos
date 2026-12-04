import { Link } from 'react-router-dom'
import { useBoletines } from '../hooks/useBoletines'
import { useIdioma } from '../hooks/useIdioma'
import { idDeNumero, mesYAnio, rutaBoletin } from '../utils/boletines'
import CargandoPagina from '../components/CargandoPagina'
import TapaBoletin from '../components/boletines/TapaBoletin'
import '../css/boletines.css'

const CORREO = 'nodoculturalcolonia@gmail.com'
const INSTAGRAM = 'nodocultural.colonia'

function BotonesDeNumero({ boletin, grande }) {
  const { t } = useIdioma()
  return (
    <>
      <Link to={rutaBoletin(boletin)} className={`rv-btn ${grande ? 'rv-btn--verde' : 'rv-btn--enlace'}`}>
        {grande && <i className="fa-solid fa-book-open" aria-hidden="true"></i>}
        {grande ? ' ' : ''}{grande ? t('boletines.leerAhora') : t('boletines.leer')}
      </Link>
      {boletin.archivo && (
        <a href={boletin.archivo} download className={`rv-btn ${grande ? 'rv-btn--contorno' : 'rv-btn--enlace rv-btn--suave'}`}>
          {grande && <i className="fa-solid fa-download" aria-hidden="true"></i>}
          {grande ? ' ' : ''}{t('boletines.descargarPdf')}
          {grande && <small>({t('boletines.opcional')})</small>}
        </a>
      )}
    </>
  )
}

function Boletines() {
  const { t, idioma } = useIdioma()
  const { cargando, error, lista, ultimo } = useBoletines()
  const hayPdf = lista.some((boletin) => boletin.archivo)

  const pasos = [
    { n: '1', t: t('boletines.paso1.t'), d: t('boletines.paso1.d') },
    ...(hayPdf ? [{ n: '2', t: t('boletines.paso2.t'), d: t('boletines.paso2.d') }] : []),
    { n: String(hayPdf ? 3 : 2), t: t('boletines.paso3.t'), d: t('boletines.paso3.d') },
  ]

  if (cargando) return <CargandoPagina />

  return (
    <main id="contenido" className="rv-main">
      <header className="rv-cabecera">
        <nav aria-label={t('boletines.ubicacion')} className="rv-migas">
          <Link to="/">{t('boletines.inicio')}</Link> / <span aria-current="page">{t('nav.boletin')}</span>
        </nav>
        <h1>{t('nav.boletin')}</h1>
        <p>{t('boletines.intro')}{hayPdf ? ' ' + t('boletines.introPdf') : ''}</p>
      </header>

      {error && <p className="admin-vacio" role="alert">{t('api.errorServidor')}</p>}

      {!error && !ultimo && (
        <section className="rv-vacio" aria-labelledby="rvVacioTitulo">
          <strong className="rv-proxima__n">Nº 01</strong>
          <h2 id="rvVacioTitulo">{t('boletines.vacioTitulo')}</h2>
          <p>{t('boletines.vacioTexto')}</p>
        </section>
      )}

      {ultimo && (
        <section className="rv-ultimo" aria-labelledby="rvUltimoTitulo">
          <div className="rv-ultimo__tapa"><TapaBoletin boletin={ultimo} /></div>
          <div className="rv-ultimo__texto">
            <span className="rv-pildora">{t('boletines.ultimo')} · {mesYAnio(ultimo, idioma)}</span>
            <h2 id="rvUltimoTitulo">{ultimo.titulo}</h2>
            <p className="rv-ultimo__numero">{[t('boletines.numero', { n: idDeNumero(ultimo) }), ultimo.edicion].filter(Boolean).join(' · ')}</p>
            {ultimo.descripcion && <p className="rv-ultimo__resumen">{ultimo.descripcion}</p>}
            {ultimo.secciones.length > 0 && (
              <ul className="rv-chips">
                {ultimo.secciones.map((seccion, posicion) => <li key={posicion}>{seccion.titulo}</li>)}
              </ul>
            )}
            <div className="rv-acciones">
              <BotonesDeNumero boletin={ultimo} grande />
            </div>
            <p className="rv-independiente">{t('boletines.independiente')}</p>
          </div>
        </section>
      )}

      {ultimo && (
        <section aria-labelledby="rvTodosTitulo">
          <h2 id="rvTodosTitulo" className="rv-titulo-seccion">{t('boletines.todos')}</h2>
          <div className="rv-grilla">
            {lista.map((boletin) => (
              <article className="rv-tarjeta" key={boletin.id}>
                <div className="rv-tarjeta__tapa"><TapaBoletin boletin={boletin} /></div>
                <div>
                  <span className="rv-tarjeta__fecha">{t('boletines.insignia', { n: idDeNumero(boletin) })} · {mesYAnio(boletin, idioma)}</span>
                  <h3>{boletin.titulo}</h3>
                </div>
                <div className="rv-tarjeta__acciones"><BotonesDeNumero boletin={boletin} /></div>
              </article>
            ))}
            <article className="rv-tarjeta rv-tarjeta--proxima">
              <strong className="rv-proxima__n">Nº {String(ultimo.numero + 1).padStart(2, '0')}</strong>
              <strong>{t('boletines.enPrepTitulo')}</strong>
              <span>{t('boletines.enPrepTexto')}</span>
            </article>
            <article className="rv-tarjeta rv-tarjeta--invita">
              <h3>{t('boletines.invita.t')}</h3>
              <p>{t('boletines.invita.d')}</p>
              <a href="#participa">{t('boletines.comoParticipar')}</a>
            </article>
          </div>
        </section>
      )}

      <section aria-labelledby="rvComoTitulo">
        <h2 id="rvComoTitulo" className="rv-titulo-seccion">{t('boletines.comoSeLee')}</h2>
        <ol className="rv-pasos">
          {pasos.map((paso) => (
            <li key={paso.n}>
              <span className="rv-pasos__n" aria-hidden="true">{paso.n}</span>
              <div><strong>{paso.t}</strong><p>{paso.d}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section id="participa" className="rv-participa" aria-labelledby="rvParticipaTitulo">
        <div>
          <h2 id="rvParticipaTitulo">{t('boletines.participa.t')}</h2>
          <p>{t('boletines.participa.d')}</p>
        </div>
        <ul>
          <li><a href={'mailto:' + CORREO}><i className="fa-regular fa-envelope" aria-hidden="true"></i> {CORREO}</a></li>
          <li>
            <a href={'https://www.instagram.com/' + INSTAGRAM + '/'} target="_blank" rel="noopener noreferrer">
              <i className="fa-brands fa-instagram" aria-hidden="true"></i> @{INSTAGRAM}
              <span className="visually-hidden"> ({t('boletines.seAbreAfuera')})</span>
            </a>
          </li>
        </ul>
      </section>
    </main>
  )
}

export default Boletines
