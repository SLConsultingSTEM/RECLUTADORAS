/**
 * Solicitud por reclutadora: la coordinadora le pide a cada reclutadora, por
 * proyecto, filas como las de la hoja PERFIL REQUERIDO. Si la reclutadora tiene
 * filas, la API solo le deja registrar personas que cumplan una fila con cupo.
 */

/** Filtro sobre un campo del formulario (por su nombreCampo). */
export interface CondicionSolicitud {
  campo: string
  /** Para listas: valores aceptados. */
  valores?: string[]
  /** Para números; en fechas es la edad en años. */
  min?: number
  max?: number
}

export interface FilaSolicitud {
  /** Vacío en una fila nueva que aún no se guarda. */
  id: string
  /** Vacío: cualquier ciudad del proyecto. */
  ciudad: string
  cantidad: number
  /** null: sin reparto por sexo. */
  hombres: number | null
  mujeres: number | null
  condiciones: CondicionSolicitud[]
  caracteristicas: string
  /** Avance: inscritas en la fila que no fueron rechazadas. */
  registrados: number
  registradosHombres: number
  registradosMujeres: number
}

export interface ReclutadoraSolicitud {
  id: string
  nombre: string
  /** Cuántas filas tiene en el proyecto. */
  filas: number
}

export interface Solicitudes {
  /** Solo llega para la coordinadora. */
  reclutadoras?: ReclutadoraSolicitud[]
  filas: FilaSolicitud[]
}

export interface SolicitudRepository {
  /** La reclutadora recibe las suyas; la coordinadora, la lista y las de quien escoja. */
  listar(proyectoId: string, reclutadoraId?: string): Promise<Solicitudes>
  guardar(proyectoId: string, reclutadoraId: string, filas: FilaSolicitud[]): Promise<FilaSolicitud[]>
}
