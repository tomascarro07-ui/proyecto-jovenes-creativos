import { useState } from 'react'
import { useIdioma } from '../../hooks/useIdioma'
import { aspectoDe, idDeNumero, mesYAnio, urlPagina } from '../../utils/boletines'

// Tapa del número: es la primera página. Si la imagen no carga, dibuja una tapa de reemplazo con el título,
// para que el sitio nunca muestre una imagen rota.
function TapaBoletin({ boletin }) {
  const { t, idioma } = useIdioma()
  const [fallo, setFallo] = useState(false)
  const [ancho, alto] = aspectoDe(boletin)
  const estilo = { aspectRatio: `${ancho} / ${alto}` }
  const id = idDeNumero(boletin)
  const alternativo = t('boletines.tapaAlt', { n: id, titulo: boletin.titulo })

  if (!fallo) {
    return (
      <div className="rv-tapa" style={estilo}>
        <img src={urlPagina(boletin, 1)} alt={alternativo} onError={() => setFallo(true)} decoding="async" />
      </div>
    )
  }
  return (
    <div className="rv-tapa rv-tapa--dibujada" style={estilo} role="img" aria-label={alternativo}>
      <div className="rv-tapa__interior" aria-hidden="true">
        <div className="rv-tapa__cab"><span>Nodo Cultural</span><span>Nº {id}</span></div>
        <svg viewBox="0 0 100 56" focusable="false">
          <g stroke="#cdb87a" strokeWidth=".5" fill="none" opacity=".75">
            <path d="M10 40 L30 16 L52 32 L76 12 L90 40 L62 50 L38 48 L10 40 M30 16 L38 48 M52 32 L62 50 M52 32 L90 40 M30 16 L76 12" />
            <circle cx="52" cy="32" r="8" />
            <circle cx="52" cy="32" r="14" opacity=".5" />
          </g>
          <g fill="#e3d3a1">
            <circle cx="10" cy="40" r="1.9" /><circle cx="30" cy="16" r="1.9" /><circle cx="52" cy="32" r="3" />
            <circle cx="76" cy="12" r="1.9" /><circle cx="90" cy="40" r="1.9" /><circle cx="62" cy="50" r="1.9" /><circle cx="38" cy="48" r="1.9" />
          </g>
        </svg>
        <div>
          <p className="rv-tapa__titulo">{boletin.titulo}</p>
          <p className="rv-tapa__sub">{[boletin.edicion, mesYAnio(boletin, idioma)].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="rv-tapa__pie"><span>Cultura</span><span>·</span><span>Patrimonio</span><span>·</span><span>Diseño</span></div>
      </div>
    </div>
  )
}

export default TapaBoletin
