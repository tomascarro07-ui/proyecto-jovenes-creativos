import { useState } from 'react'
import { admin, rutaOriginal, rutaPublica } from '../../api'
import { avisarAdmin } from '../../utils/avisos'
import { prepararImagen } from '../../utils/imagen'
import { leer } from '../../utils/lugar'
import BotonesForm from './BotonesForm'

const MAX_PDF_MB = 3
const MAX_PAGINAS = 60
const MAX_SECCIONES = 8
// Las páginas del boletín se leen en pantalla: 1800 px de alto alcanzan para que se vean nítidas con zoom.
const LADO_PAGINA = 1800
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const HOY = new Date()
const ANIO_ACTUAL = HOY.getFullYear()
const MES_ACTUAL = HOY.getMonth() + 1

let contadorPaginas = 0

function leerComoBase64(archivo) {
  return new Promise((ok, fallo) => {
    const lector = new FileReader()
    lector.onload = () => ok(lector.result)
    lector.onerror = () => fallo(new Error('No se pudo leer el archivo'))
    lector.readAsDataURL(archivo)
  })
}

// Las páginas ya guardadas vuelven del servidor con la dirección completa; hay que guardarlas como /api/imagenes/...
function paginasGuardadas(inicial) {
  return ((inicial && inicial.imagenes) || []).map((direccion) => ({ clave: direccion, url: rutaOriginal(direccion), vista: direccion }))
}

function FormBoletin({ inicial = null, siguienteNumero = 1, alGuardar, alCancelar }) {
  const editando = Boolean(inicial)
  const datosIniciales = inicial || {}
  const [paginas, setPaginas] = useState(() => paginasGuardadas(inicial))
  const [secciones, setSecciones] = useState(() => (inicial && inicial.secciones ? inicial.secciones.map((s) => ({ titulo: s.titulo, texto: s.texto || '' })) : []))
  const [publicado, setPublicado] = useState(inicial ? inicial.publicado : true)
  const [quitarPdf, setQuitarPdf] = useState(false)
  const [preparando, setPreparando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [progreso, setProgreso] = useState('')

  async function alElegirPaginas(evento) {
    const archivos = Array.from(evento.target.files)
    evento.target.value = ''
    if (archivos.length === 0) return
    if (paginas.length + archivos.length > MAX_PAGINAS) {
      avisarAdmin(`Un boletín admite hasta ${MAX_PAGINAS} páginas.`, 'advertencia')
      return
    }
    archivos.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
    setPreparando(true)
    const nuevas = []
    for (const archivo of archivos) {
      try {
        const imagen = await prepararImagen(archivo, LADO_PAGINA)
        contadorPaginas += 1
        nuevas.push({ clave: 'nueva-' + contadorPaginas, datos: imagen.datos, vista: imagen.datos, ancho: imagen.ancho, alto: imagen.alto, nombre: archivo.name })
      } catch (error) {
        avisarAdmin(`${archivo.name}: ${error.message}`, 'advertencia')
      }
    }
    setPaginas((actuales) => [...actuales, ...nuevas])
    setPreparando(false)
  }

  function mover(posicion, salto) {
    setPaginas((actuales) => {
      const destino = posicion + salto
      if (destino < 0 || destino >= actuales.length) return actuales
      const copia = actuales.slice()
      ;[copia[posicion], copia[destino]] = [copia[destino], copia[posicion]]
      return copia
    })
  }

  const quitarPagina = (posicion) => setPaginas((actuales) => actuales.filter((_, i) => i !== posicion))
  const cambiarSeccion = (posicion, campo, valor) => setSecciones((actuales) => actuales.map((s, i) => (i === posicion ? { ...s, [campo]: valor } : s)))
  const agregarSeccion = () => setSecciones((actuales) => (actuales.length >= MAX_SECCIONES ? actuales : [...actuales, { titulo: '', texto: '' }]))
  const quitarSeccion = (posicion) => setSecciones((actuales) => actuales.filter((_, i) => i !== posicion))

  async function alEnviar(evento) {
    evento.preventDefault()
    const form = evento.currentTarget
    if (paginas.length === 0) {
      avisarAdmin('Subí al menos una página del boletín (imágenes JPG, PNG o WebP).', 'advertencia')
      return
    }
    const pdf = form.elements['boletin-pdf'].files[0]
    if (pdf && pdf.type !== 'application/pdf' && !pdf.name.toLowerCase().endsWith('.pdf')) {
      avisarAdmin('El archivo para descargar tiene que ser un PDF.', 'advertencia')
      return
    }
    if (pdf && pdf.size > MAX_PDF_MB * 1024 * 1024) {
      avisarAdmin(`El PDF pesa más de ${MAX_PDF_MB} MB. Probá comprimirlo o dejá este campo vacío: el boletín se lee igual en pantalla.`, 'advertencia')
      return
    }

    setEnviando(true)
    try {
      const direcciones = []
      for (let posicion = 0; posicion < paginas.length; posicion++) {
        const pagina = paginas[posicion]
        if (pagina.url) {
          direcciones.push(pagina.url)
          continue
        }
        setProgreso(`Subiendo página ${posicion + 1} de ${paginas.length}…`)
        const subida = await admin.subirImagen(pagina.datos, pagina.nombre)
        direcciones.push(subida.url)
        // Si algo falla más adelante, al reintentar no se vuelve a subir lo que ya subió.
        setPaginas((actuales) => actuales.map((otra) => (otra.clave === pagina.clave ? { ...otra, url: subida.url, datos: undefined } : otra)))
      }
      setProgreso('Guardando el boletín…')

      const primera = paginas[0]
      const datos = {
        numero: Number(leer(form, 'boletin-numero')),
        titulo: leer(form, 'boletin-titulo').trim(),
        edicion: leer(form, 'boletin-edicion').trim(),
        descripcion: leer(form, 'boletin-descripcion').trim(),
        mes: Number(leer(form, 'boletin-mes')),
        anio: Number(leer(form, 'boletin-anio')),
        imagenes: direcciones,
        ancho: primera.ancho || datosIniciales.ancho || 148,
        alto: primera.alto || datosIniciales.alto || 210,
        secciones: secciones.filter((s) => s.titulo.trim()).map((s) => ({ titulo: s.titulo.trim(), texto: s.texto.trim() })),
        publicado,
      }
      if (pdf) {
        datos.pdf = await leerComoBase64(pdf)
        datos.pdfNombre = pdf.name
      } else if (editando && quitarPdf) {
        datos.quitarPdf = true
      }
      if (editando) await admin.editar('boletines', inicial.id, datos)
      else await admin.crear('boletines', datos)
      await alGuardar()
    } catch (error) {
      avisarAdmin('No se pudo guardar el boletín: ' + error.message)
      setEnviando(false)
      setProgreso('')
    }
  }

  const ocupado = enviando || preparando

  return (
    <form id="formBoletin" className="auth-form" onSubmit={alEnviar}>
      <div className="auth-fila">
        <div className="auth-campo">
          <label htmlFor="boletin-numero">Número</label>
          <input type="number" id="boletin-numero" required min="1" max="999" step="1" defaultValue={datosIniciales.numero || siguienteNumero} />
        </div>
        <div className="auth-campo">
          <label htmlFor="boletin-edicion">Edición (opcional)</label>
          <input type="text" id="boletin-edicion" maxLength="60" defaultValue={datosIniciales.edicion} placeholder="Ej: Edición inaugural" />
        </div>
      </div>
      <div className="auth-campo">
        <label htmlFor="boletin-titulo">Título</label>
        <input type="text" id="boletin-titulo" required maxLength="120" defaultValue={datosIniciales.titulo} placeholder="Ej: La cultura que nos conecta" />
      </div>
      <div className="auth-fila">
        <div className="auth-campo">
          <label htmlFor="boletin-mes">Mes de salida</label>
          <select id="boletin-mes" required defaultValue={datosIniciales.mes || MES_ACTUAL}>
            {MESES.map((nombre, i) => <option key={nombre} value={i + 1}>{nombre}</option>)}
          </select>
        </div>
        <div className="auth-campo">
          <label htmlFor="boletin-anio">Año</label>
          <input type="number" id="boletin-anio" required min="2020" max="2100" step="1" defaultValue={datosIniciales.anio || ANIO_ACTUAL} />
        </div>
      </div>
      <div className="auth-campo">
        <label htmlFor="boletin-descripcion">Descripción corta (opcional)</label>
        <textarea id="boletin-descripcion" rows="3" maxLength="600" defaultValue={datosIniciales.descripcion} placeholder="Dos o tres líneas que invitan a leerlo. Se muestra en la portada del sitio."></textarea>
      </div>

      <fieldset className="bn-adm-grupo">
        <legend>Páginas del boletín</legend>
        <p className="bn-adm-ayuda">
          Subí las páginas como imágenes (JPG, PNG o WebP), <strong>en orden de lectura</strong>: la primera es la tapa. Podés elegir todas juntas; se ordenan por nombre de archivo (01, 02, 03…) y después las podés mover. Exportalas desde Canva, Acrobat o tu programa de diseño con «Exportar como imagen».
        </p>
        <label className="nc-btn nc-btn--outline nc-btn--mini bn-adm-subir">
          <i className={preparando ? 'fa-solid fa-spinner fa-spin' : 'fa-solid fa-images'} aria-hidden="true"></i>
          {' '}
          {preparando ? 'Preparando imágenes…' : 'Agregar páginas'}
          <input type="file" id="boletin-paginas" className="visually-hidden" accept="image/*" multiple onChange={alElegirPaginas} disabled={ocupado} />
        </label>
        {paginas.length > 0 && (
          <ol className="bn-adm-paginas" aria-label="Páginas cargadas">
            {paginas.map((pagina, posicion) => (
              <li key={pagina.clave}>
                <img src={rutaPublica(pagina.vista)} alt={`Página ${posicion + 1}`} />
                <span className="bn-adm-paginas__n">{posicion + 1}</span>
                <div className="bn-adm-paginas__acciones">
                  <button type="button" onClick={() => mover(posicion, -1)} disabled={ocupado || posicion === 0} aria-label={`Mover la página ${posicion + 1} hacia el principio`}>
                    <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
                  </button>
                  <button type="button" onClick={() => mover(posicion, 1)} disabled={ocupado || posicion === paginas.length - 1} aria-label={`Mover la página ${posicion + 1} hacia el final`}>
                    <i className="fa-solid fa-arrow-right" aria-hidden="true"></i>
                  </button>
                  <button type="button" onClick={() => quitarPagina(posicion)} disabled={ocupado} aria-label={`Quitar la página ${posicion + 1}`}>
                    <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <p className="bn-adm-cuenta" role="status">{paginas.length === 0 ? 'Todavía no hay páginas.' : `${paginas.length} ${paginas.length === 1 ? 'página' : 'páginas'}.`}</p>
      </fieldset>

      <fieldset className="bn-adm-grupo">
        <legend>Dentro de este número (opcional)</legend>
        <p className="bn-adm-ayuda">Hasta {MAX_SECCIONES} secciones que se muestran como un resumen en la portada del sitio.</p>
        {secciones.map((seccion, posicion) => (
          <div className="bn-adm-seccion" key={posicion}>
            <div className="auth-campo">
              <label htmlFor={`boletin-seccion-t-${posicion}`}>Título de la sección {posicion + 1}</label>
              <input type="text" id={`boletin-seccion-t-${posicion}`} maxLength="60" value={seccion.titulo} onChange={(e) => cambiarSeccion(posicion, 'titulo', e.target.value)} />
            </div>
            <div className="auth-campo">
              <label htmlFor={`boletin-seccion-d-${posicion}`}>Una línea que la explique</label>
              <input type="text" id={`boletin-seccion-d-${posicion}`} maxLength="200" value={seccion.texto} onChange={(e) => cambiarSeccion(posicion, 'texto', e.target.value)} />
            </div>
            <button type="button" className="nc-btn nc-btn--outline nc-btn--mini" onClick={() => quitarSeccion(posicion)} aria-label={`Quitar la sección ${posicion + 1}`}>Quitar</button>
          </div>
        ))}
        {secciones.length < MAX_SECCIONES && (
          <button type="button" className="nc-btn nc-btn--outline nc-btn--mini bn-adm-subir" onClick={agregarSeccion}>
            <i className="fa-solid fa-plus" aria-hidden="true"></i> Agregar sección
          </button>
        )}
      </fieldset>

      <div className="auth-campo">
        <label htmlFor="boletin-pdf">{editando && datosIniciales.archivo ? `Reemplazar el PDF para descargar (opcional, hasta ${MAX_PDF_MB} MB)` : `PDF para descargar (opcional, hasta ${MAX_PDF_MB} MB)`}</label>
        <input type="file" id="boletin-pdf" accept="application/pdf,.pdf" />
        <small className="bn-adm-ayuda">Si no subís un PDF, el boletín se lee igual en pantalla y simplemente no aparece el botón de descarga.</small>
        {editando && datosIniciales.archivo && (
          <label className="bn-adm-check">
            <input type="checkbox" checked={quitarPdf} onChange={(e) => setQuitarPdf(e.target.checked)} /> Quitar el PDF que ya está cargado
          </label>
        )}
      </div>

      <label className="bn-adm-check">
        <input type="checkbox" checked={publicado} onChange={(e) => setPublicado(e.target.checked)} /> Publicado (se ve en el sitio). Si lo desmarcás, queda oculto.
      </label>

      {progreso && <p className="bn-adm-progreso" role="status">{progreso}</p>}
      <BotonesForm editando={editando} textoAgregar="Subir boletín" enviando={enviando} alCancelar={alCancelar} />
    </form>
  )
}

export default FormBoletin
