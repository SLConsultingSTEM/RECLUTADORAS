import type { CampoEspecifico, CampoTipo, Proyecto } from '@modules/proyectos/domain/types'
import type {
  CondicionSolicitud,
  FilaSolicitud,
  SolicitudRepository,
} from '@modules/solicitudes/domain/types'

/** Campo del formulario por el que la coordinadora puede filtrar. */
export interface CampoCondicionable {
  nombreCampo: string
  etiqueta: string
  tipo: CampoTipo
  opciones: string[]
}

/** Listas (con opciones), números y fechas: lo demás es texto libre y no se puede comparar. */
export function camposCondicionables(
  proyecto: Pick<Proyecto, 'camposEspecificos'>,
): CampoCondicionable[] {
  return proyecto.camposEspecificos
    .filter(
      (c: CampoEspecifico) =>
        (c.tipo === 'select' && (c.opciones?.length ?? 0) > 0) ||
        c.tipo === 'number' ||
        c.tipo === 'date',
    )
    .map((c) => ({
      nombreCampo: c.nombreCampo,
      etiqueta: c.etiqueta || c.nombreCampo,
      tipo: c.tipo,
      opciones: c.opciones ?? [],
    }))
}

export function filaVacia(): FilaSolicitud {
  return {
    id: '',
    ciudad: '',
    cantidad: 1,
    hombres: null,
    mujeres: null,
    condiciones: [],
    caracteristicas: '',
    registrados: 0,
    registradosHombres: 0,
    registradosMujeres: 0,
  }
}

export function condicionVacia(campo: CampoCondicionable): CondicionSolicitud {
  return campo.tipo === 'select'
    ? { campo: campo.nombreCampo, valores: [] }
    : { campo: campo.nombreCampo }
}

export function faltan(fila: FilaSolicitud) {
  return Math.max(fila.cantidad - fila.registrados, 0)
}

export function faltanHombres(fila: FilaSolicitud) {
  return fila.hombres == null ? null : Math.max(fila.hombres - fila.registradosHombres, 0)
}

export function faltanMujeres(fila: FilaSolicitud) {
  return fila.mujeres == null ? null : Math.max(fila.mujeres - fila.registradosMujeres, 0)
}

export function totales(filas: FilaSolicitud[]) {
  const pedidos = filas.reduce((s, f) => s + f.cantidad, 0)
  const registrados = filas.reduce((s, f) => s + Math.min(f.registrados, f.cantidad), 0)
  return { pedidos, registrados, faltan: Math.max(pedidos - registrados, 0) }
}

function rango(min?: number, max?: number, unidad = '') {
  const u = unidad ? ` ${unidad}` : ''
  if (min != null && max != null) return `${min} a ${max}${u}`
  if (min != null) return `${min}${u} o más`
  if (max != null) return `hasta ${max}${u}`
  return ''
}

/** "Estrato: 3 o 4", "Fecha de nacimiento: 18 a 35 años". */
export function describirCondicion(cond: CondicionSolicitud, campos: CampoCondicionable[]) {
  const campo = campos.find((c) => c.nombreCampo === cond.campo)
  const etiqueta = campo?.etiqueta ?? cond.campo
  if (cond.valores && cond.valores.length > 0) return `${etiqueta}: ${cond.valores.join(' o ')}`
  const texto = rango(cond.min, cond.max, campo?.tipo === 'date' ? 'años' : '')
  return texto ? `${etiqueta}: ${texto}` : etiqueta
}

/** "3 H / 2 M"; vacío si la fila no reparte por sexo. */
export function describirSexo(fila: FilaSolicitud) {
  const partes: string[] = []
  if (fila.hombres != null) partes.push(`${fila.hombres} H`)
  if (fila.mujeres != null) partes.push(`${fila.mujeres} M`)
  return partes.join(' / ')
}

/** Mismas reglas que la API (models.ValidarFilasSolicitud), para avisar antes de guardar. */
export function validarFilas(filas: FilaSolicitud[]): string {
  for (let i = 0; i < filas.length; i++) {
    const f = filas[i]
    if (!f) continue
    const n = i + 1
    if (!Number.isInteger(f.cantidad) || f.cantidad <= 0) {
      return `La fila ${n} necesita una cantidad mayor que cero.`
    }
    const h = f.hombres ?? 0
    const m = f.mujeres ?? 0
    if (h < 0 || m < 0) return `La fila ${n} tiene una cantidad por sexo negativa.`
    if (h + m > f.cantidad) {
      return `En la fila ${n} hombres + mujeres (${h + m}) pasa la cantidad (${f.cantidad}).`
    }
    for (const c of f.condiciones) {
      if (!c.campo) return `La fila ${n} tiene una condición sin campo.`
      if ((c.valores?.length ?? 0) === 0 && c.min == null && c.max == null) {
        return `Escoge al menos un valor para «${c.campo}» en la fila ${n}.`
      }
      if (c.min != null && c.max != null && c.min > c.max) {
        return `En la fila ${n} el mínimo de «${c.campo}» pasa el máximo.`
      }
    }
  }
  return ''
}

/** Deja en cada condición solo lo que aplica: valores para listas, min/max para lo demás. */
export function limpiarFilas(filas: FilaSolicitud[]): FilaSolicitud[] {
  return filas.map((f) => ({
    ...f,
    ciudad: f.ciudad.trim(),
    caracteristicas: f.caracteristicas.trim(),
    condiciones: f.condiciones.map((c) =>
      c.valores && c.valores.length > 0
        ? { campo: c.campo, valores: c.valores }
        : {
            campo: c.campo,
            ...(c.min != null ? { min: c.min } : {}),
            ...(c.max != null ? { max: c.max } : {}),
          },
    ),
  }))
}

export function listarSolicitudesUseCase(
  repo: SolicitudRepository,
  proyectoId: string,
  reclutadoraId?: string,
) {
  return repo.listar(proyectoId, reclutadoraId)
}

export function guardarSolicitudUseCase(
  repo: SolicitudRepository,
  proyectoId: string,
  reclutadoraId: string,
  filas: FilaSolicitud[],
) {
  const error = validarFilas(filas)
  if (error) return Promise.reject(new Error(error))
  return repo.guardar(proyectoId, reclutadoraId, limpiarFilas(filas))
}
