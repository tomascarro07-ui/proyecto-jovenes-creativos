import { Link } from 'react-router-dom'
import { useIdioma } from '../hooks/useIdioma'
import { REVISTAS, mesYAnio, rutaRevista, ultimaRevista } from '../utils/revistas'
import TapaRevista from '../components/revista/TapaRevista'
import '../css/revista.css'

const CORREO = 'nodoculturalcolonia@gmail.com'
const INSTAGRAM = 'nodocultural.colonia'

function BotonesDeNumero({ revista, grande }) {
  const { t } = useIdioma()
  return (
    <>
      <Link to={rutaRevista(revista)} className={`rv-btn ${grande ? 'rv-btn--verde' : 'rv-btn--enlace'}`}>
        {grande && <i className="fa-solid fa-book-open" aria-hidden="true"></i>}
        {grande ? ' ' : ''}{grande ? t('rev.leerAhora') : t('rev.leer')}
      </Link>
      {revista.pdf && (
        <a href={revista.pdf} download className={`rv-btn ${grande ? 'rv-btn--contorno' : 'rv-btn--enlace rv-btn--suave'}`}>
          {grande && <i className="fa-solid fa-download" aria-hidden="true"></i>}
          {grande ? ' ' : ''}{t('rev.descargarPdf')}
          {grande && <small>({t('rev.opcional')})</small>}
        </a>
      )}
    </>
  )
}

function Revista() {
  const { t, idioma } = useIdioma()
  const ultima = ultimaRevista()
  const clave = 'rev.n' + ultima.id
  const hayPdf = REVISTAS.some((revista) => revista.pdf)

  const pasos = [
    { n: '1', t: t('rev.paso1.t'), d: t('rev.paso1.d') },
    ...(hayPdf ? [{ n: '2', t: t('rev.paso2.t'), d: t('rev.paso2.d') }] : []),
    { n: String(hayPdf ? 3 : 2), t: t('rev.paso3.t'), d: t('rev.paso3.d') },
  ]

  return (
    <main id="contenido" className="rv-main">
      <header className="rv-cabecera">
        <nav aria-label={t('rev.ubicacion')} className="rv-migas">
          <Link to="/">{t('rev.inicio')}</Link> / <span aria-current="page">{t('nav.revista')}</span>
        </nav>
        <h1>{t('nav.revista')}</h1>
        <p>{t('rev.intro')}{hayPdf ? ' ' + t('rev.introPdf') : ''}</p>
      </header>

      <section className="rv-ultimo" aria-labelledby="rvUltimoTitulo">
        <div className="rv-ultimo__tapa"><TapaRevista revista={ultima} /></div>
        <div className="rv-ultimo__texto">
          <span className="rv-pildora">{t('rev.ultimo')} · {mesYAnio(ultima, idioma)}</span>
          <h2 id="rvUltimoTitulo">{ultima.titulo}</h2>
          <p className="rv-ultimo__numero">{t('rev.numero', { n: ultima.id })} · {t('rev.edicion.' + ultima.edicion)}</p>
          <p className="rv-ultimo__resumen">{t(clave + '.resumen')}</p>
          <ul className="rv-chips">
            {ultima.secciones.map((seccion) => <li key={seccion}>{t(clave + '.' + seccion + '.t')}</li>)}
          </ul>
          <div className="rv-acciones">
            <BotonesDeNumero revista={ultima} grande />
          </div>
          <p className="rv-independiente">{t('rev.independiente')}</p>
        </div>
      </section>

      <section aria-labelledby="rvTodosTitulo">
        <h2 id="rvTodosTitulo" className="rv-titulo-seccion">{t('rev.todos')}</h2>
        <div className="rv-grilla">
          {REVISTAS.map((revista) => (
            <article className="rv-tarjeta" key={revista.id}>
              <div className="rv-tarjeta__tapa"><TapaRevista revista={revista} /></div>
              <div>
                <span className="rv-tarjeta__fecha">{t('rev.insignia', { n: revista.id })} · {mesYAnio(revista, idioma)}</span>
                <h3>{revista.titulo}</h3>
              </div>
              <div className="rv-tarjeta__acciones"><BotonesDeNumero revista={revista} /></div>
            </article>
          ))}
          <article className="rv-tarjeta rv-tarjeta--proxima">
            <strong className="rv-proxima__n">Nº {String(ultima.numero + 1).padStart(2, '0')}</strong>
            <strong>{t('rev.enPrepTitulo')}</strong>
            <span>{t('rev.enPrepTexto')}</span>
          </article>
          <article className="rv-tarjeta rv-tarjeta--invita">
            <h3>{t('rev.invita.t')}</h3>
            <p>{t('rev.invita.d')}</p>
            <a href="#participa">{t('rev.comoParticipar')}</a>
          </article>
        </div>
      </section>

      <section aria-labelledby="rvComoTitulo">
        <h2 id="rvComoTitulo" className="rv-titulo-seccion">{t('rev.comoSeLee')}</h2>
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
          <h2 id="rvParticipaTitulo">{t('rev.participa.t')}</h2>
          <p>{t('rev.participa.d')}</p>
        </div>
        <ul>
          <li><a href={'mailto:' + CORREO}><i className="fa-regular fa-envelope" aria-hidden="true"></i> {CORREO}</a></li>
          <li>
            <a href={'https://www.instagram.com/' + INSTAGRAM + '/'} target="_blank" rel="noopener noreferrer">
              <i className="fa-brands fa-instagram" aria-hidden="true"></i> @{INSTAGRAM}
              <span className="visually-hidden"> ({t('rev.seAbreAfuera')})</span>
            </a>
          </li>
        </ul>
      </section>
    </main>
  )
}

export default Revista
