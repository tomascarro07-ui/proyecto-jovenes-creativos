import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useIdioma } from '../hooks/useIdioma'
import TextoRico from './TextoRico'

// Poné esto en false cuando las charlas, talleres y recorridos sean reales:
// la barra desaparece de todo el sitio sin tocar nada más.
const MOSTRAR_AVISO_PRUEBA = true

// Secciones donde hay actividades de ejemplo (listado y detalle de cada una).
const SECCIONES_DE_PRUEBA = ['charlas', 'cursos', 'recorridos']

function esSeccionDePrueba(pathname) {
  const base = (pathname.split('/').filter(Boolean)[0] || '').replace(/\.html$/, '')
  return SECCIONES_DE_PRUEBA.includes(base)
}

function Barra() {
  const { t } = useIdioma()
  const [cerrado, setCerrado] = useState(false)

  if (cerrado) return null

  return (
    <div className="aviso-prueba" role="status">
      <span className="aviso-prueba__etiqueta">{t('prueba.etiqueta')}</span>
      <p className="aviso-prueba__texto">
        <TextoRico clave="prueba.texto" />
      </p>
      <button type="button" className="aviso-prueba__cerrar" onClick={() => setCerrado(true)} aria-label={t('hd.cerrarAviso')}>
        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    </div>
  )
}

function AvisoPrueba() {
  const { pathname } = useLocation()

  if (!MOSTRAR_AVISO_PRUEBA || !esSeccionDePrueba(pathname)) return null

  // La key hace que, al entrar a otra actividad, la barra vuelva a aparecer aunque se haya cerrado antes.
  return <Barra key={pathname} />
}

export default AvisoPrueba
