import { ROLES } from '@modules/auth/domain/roles'
import type {
  FilaSolicitud,
  ReclutadoraSolicitud,
  SolicitudRepository,
  Solicitudes,
} from '@modules/solicitudes/domain/types'
import { readSession } from '@shared/security/sessionStorage'

const reclutadoras: Omit<ReclutadoraSolicitud, 'filas'>[] = [
  { id: 'r-yury', nombre: 'YURY (ejemplo)' },
  { id: 'r-paola', nombre: 'PAOLA (ejemplo)' },
  { id: 'r-diana', nombre: 'DIANA (ejemplo)' },
]

// Se guarda en sessionStorage para que sobreviva al recargar (p. ej. al
// cambiar de coordinadora a reclutadora en mock).
const STORE_KEY = 'reclutadoras.mock.solicitudes'

function leerStore(): Map<string, FilaSolicitud[]> {
  try {
    const raw = sessionStorage.getItem(STORE_KEY)
    return new Map(raw ? (JSON.parse(raw) as [string, FilaSolicitud[]][]) : [])
  } catch {
    return new Map()
  }
}

const store = leerStore()

function persistir() {
  sessionStorage.setItem(STORE_KEY, JSON.stringify([...store.entries()]))
}

function nuevoId() {
  return `fila-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function clave(proyectoId: string, reclutadoraId: string) {
  return `${proyectoId}::${reclutadoraId}`
}

/** En mock, la reclutadora que entra ve lo que se le pidió a YURY. */
function reclutadoraDeSesion() {
  return readSession()?.role === ROLES.COORDINADORA ? '' : 'r-yury'
}

/** Datos de ejemplo para desarrollo sin API (VITE_USE_MOCK). */
export class MockSolicitudRepository implements SolicitudRepository {
  async listar(proyectoId: string, reclutadoraId?: string): Promise<Solicitudes> {
    const propia = reclutadoraDeSesion()
    if (propia) return { filas: [...(store.get(clave(proyectoId, propia)) ?? [])] }
    return {
      reclutadoras: reclutadoras.map((r) => ({
        ...r,
        filas: store.get(clave(proyectoId, r.id))?.length ?? 0,
      })),
      filas: reclutadoraId ? [...(store.get(clave(proyectoId, reclutadoraId)) ?? [])] : [],
    }
  }

  async guardar(
    proyectoId: string,
    reclutadoraId: string,
    filas: FilaSolicitud[],
  ): Promise<FilaSolicitud[]> {
    const antes = new Map(
      (store.get(clave(proyectoId, reclutadoraId)) ?? []).map((f) => [f.id, f]),
    )
    const guardadas = filas.map((f) => {
      const previa = f.id ? antes.get(f.id) : undefined
      return {
        ...f,
        id: previa ? f.id : nuevoId(),
        registrados: previa?.registrados ?? 0,
        registradosHombres: previa?.registradosHombres ?? 0,
        registradosMujeres: previa?.registradosMujeres ?? 0,
      }
    })
    store.set(clave(proyectoId, reclutadoraId), guardadas)
    persistir()
    return guardadas
  }
}
