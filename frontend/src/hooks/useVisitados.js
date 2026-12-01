import { useCallback, useState } from 'react'

const CLAVE = 'nc_mapa_visitados'

function leer() {
  try {
    const crudo = localStorage.getItem(CLAVE)
    const lista = crudo ? JSON.parse(crudo) : []
    return new Set(Array.isArray(lista) ? lista.filter((id) => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

// Guarda en este dispositivo qué museos marcó la persona como visitados. No se envía a ningún servidor.
export function useVisitados() {
  const [visitados, setVisitados] = useState(leer)

  const alternar = useCallback((id) => {
    setVisitados((actuales) => {
      const nuevos = new Set(actuales)
      if (nuevos.has(id)) nuevos.delete(id)
      else nuevos.add(id)
      try {
        localStorage.setItem(CLAVE, JSON.stringify(Array.from(nuevos)))
      } catch {
        // Sin almacenamiento disponible: el progreso dura hasta cerrar la página.
      }
      return nuevos
    })
  }, [])

  return { visitados, alternar }
}
