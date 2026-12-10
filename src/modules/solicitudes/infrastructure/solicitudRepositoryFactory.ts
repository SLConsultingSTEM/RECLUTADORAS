import { env } from '@shared/config/env'
import type { SolicitudRepository } from '@modules/solicitudes/domain/types'
import { ApiSolicitudRepository } from '@modules/solicitudes/infrastructure/ApiSolicitudRepository'
import { MockSolicitudRepository } from '@modules/solicitudes/infrastructure/MockSolicitudRepository'

let instancia: SolicitudRepository | null = null

/** Una sola instancia: el mock guarda en memoria y el editor y la vista la comparten. */
export function createSolicitudRepository(): SolicitudRepository {
  instancia ??= env.useMock ? new MockSolicitudRepository() : new ApiSolicitudRepository()
  return instancia
}
