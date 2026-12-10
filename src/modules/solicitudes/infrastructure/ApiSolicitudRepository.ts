import type {
  FilaSolicitud,
  SolicitudRepository,
  Solicitudes,
} from '@modules/solicitudes/domain/types'
import { httpClient } from '@shared/api/HttpClient'
import { readSession } from '@shared/security/sessionStorage'

function token() {
  return readSession()?.token ?? null
}

function query(proyectoId: string, reclutadoraId?: string) {
  const params = new URLSearchParams({ proyecto: proyectoId })
  if (reclutadoraId) params.set('reclutadora', reclutadoraId)
  return params.toString()
}

export class ApiSolicitudRepository implements SolicitudRepository {
  listar(proyectoId: string, reclutadoraId?: string): Promise<Solicitudes> {
    return httpClient.request<Solicitudes>(
      `/api/v1/solicitudes?${query(proyectoId, reclutadoraId)}`,
      { authToken: token() },
    )
  }

  async guardar(
    proyectoId: string,
    reclutadoraId: string,
    filas: FilaSolicitud[],
  ): Promise<FilaSolicitud[]> {
    const res = await httpClient.request<Solicitudes>(
      `/api/v1/solicitudes?${query(proyectoId, reclutadoraId)}`,
      { method: 'PUT', body: { filas }, authToken: token() },
    )
    return res.filas
  }
}
