import { useIdioma } from '../../hooks/useIdioma'

function SugerenciaMapa({ museo, onVer }) {
  const { t } = useIdioma()
  return (
    <section className="mx-sugerencia" aria-labelledby="mx-titulo-sugerencia">
      <h2 id="mx-titulo-sugerencia">{t('mx.sugerencia')}</h2>
      {museo ? (
        <>
          <h3>{museo.titulo}</h3>
          {museo.descripcion && <p>{museo.descripcion}</p>}
          <button type="button" className="mx-btn mx-btn--sol" onClick={() => onVer(museo.id)}>{t('mx.verEnMapa')}</button>
        </>
      ) : (
        <p>{t('mx.todoVisitado')}</p>
      )}
    </section>
  )
}

export default SugerenciaMapa
