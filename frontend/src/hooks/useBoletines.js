import { api } from '../api'
import { useCarga } from './useCarga'

// Boletines publicados, del más nuevo al más viejo. `ultimo` es el primero (o null si todavía no hay ninguno).
export function useBoletines() {
  const carga = useCarga(() => api.boletines(), [])
  const lista = carga.datos || []
  return { ...carga, lista, ultimo: lista[0] || null }
}
