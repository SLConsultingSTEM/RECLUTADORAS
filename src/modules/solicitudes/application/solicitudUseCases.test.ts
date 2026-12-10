import { describe, expect, it } from 'vitest'
import {
  camposCondicionables,
  describirCondicion,
  describirSexo,
  faltan,
  faltanMujeres,
  filaVacia,
  limpiarFilas,
  totales,
  validarFilas,
} from '@modules/solicitudes/application/solicitudUseCases'
import type { CampoEspecifico } from '@modules/proyectos/domain/types'
import type { FilaSolicitud } from '@modules/solicitudes/domain/types'

function fila(patch: Partial<FilaSolicitud>): FilaSolicitud {
  return { ...filaVacia(), id: 'f', ...patch }
}

const campos: CampoEspecifico[] = [
  { nombreCampo: 'estrato', etiqueta: 'Estrato', tipo: 'select', opciones: ['2', '3', '4'] },
  { nombreCampo: 'nacimiento', etiqueta: 'Fecha de nacimiento', tipo: 'date' },
  { nombreCampo: 'hijos', etiqueta: 'Hijos', tipo: 'number' },
  { nombreCampo: 'nota', etiqueta: 'Nota', tipo: 'text' },
  { nombreCampo: 'vacia', etiqueta: 'Sin opciones', tipo: 'select', opciones: [] },
]

describe('camposCondicionables', () => {
  it('ofrece listas con opciones, números y fechas', () => {
    expect(camposCondicionables({ camposEspecificos: campos }).map((c) => c.nombreCampo)).toEqual([
      'estrato',
      'nacimiento',
      'hijos',
    ])
  })
})

describe('describir', () => {
  const condicionables = camposCondicionables({ camposEspecificos: campos })

  it('lista y rango de edad', () => {
    expect(describirCondicion({ campo: 'estrato', valores: ['3', '4'] }, condicionables)).toBe(
      'Estrato: 3 o 4',
    )
    expect(describirCondicion({ campo: 'nacimiento', min: 18, max: 35 }, condicionables)).toBe(
      'Fecha de nacimiento: 18 a 35 años',
    )
    expect(describirCondicion({ campo: 'hijos', min: 1 }, condicionables)).toBe('Hijos: 1 o más')
  })

  it('reparto por sexo', () => {
    expect(describirSexo(fila({ hombres: 3, mujeres: 2 }))).toBe('3 H / 2 M')
    expect(describirSexo(fila({}))).toBe('')
  })
})

describe('avance', () => {
  it('cuenta lo que falta sin pasar de cero', () => {
    expect(faltan(fila({ cantidad: 5, registrados: 2 }))).toBe(3)
    expect(faltan(fila({ cantidad: 2, registrados: 4 }))).toBe(0)
    expect(faltanMujeres(fila({ mujeres: 2, registradosMujeres: 1 }))).toBe(1)
    expect(faltanMujeres(fila({}))).toBeNull()
  })

  it('el total no suma lo que pasó de la cantidad', () => {
    const t = totales([fila({ cantidad: 5, registrados: 2 }), fila({ cantidad: 2, registrados: 4 })])
    expect(t).toEqual({ pedidos: 7, registrados: 4, faltan: 3 })
  })
})

describe('validarFilas', () => {
  it('acepta una fila como la de la hoja', () => {
    expect(
      validarFilas([
        fila({ cantidad: 5, hombres: 3, mujeres: 2, condiciones: [{ campo: 'estrato', valores: ['3'] }] }),
      ]),
    ).toBe('')
  })

  it('rechaza cantidades y condiciones incompletas', () => {
    expect(validarFilas([fila({ cantidad: 0 })])).toMatch(/mayor que cero/)
    expect(validarFilas([fila({ cantidad: 4, hombres: 3, mujeres: 2 })])).toMatch(/pasa la cantidad/)
    expect(validarFilas([fila({ condiciones: [{ campo: 'estrato', valores: [] }] })])).toMatch(
      /al menos un valor/,
    )
    expect(validarFilas([fila({ condiciones: [{ campo: 'hijos', min: 4, max: 1 }] })])).toMatch(
      /mínimo/,
    )
  })
})

describe('limpiarFilas', () => {
  it('deja solo lo que aplica a cada condición', () => {
    const [limpia] = limpiarFilas([
      fila({
        ciudad: ' Bogotá ',
        condiciones: [
          { campo: 'estrato', valores: ['3'], min: 1 },
          { campo: 'hijos', valores: [], max: 2 },
        ],
      }),
    ])
    expect(limpia?.ciudad).toBe('Bogotá')
    expect(limpia?.condiciones).toEqual([
      { campo: 'estrato', valores: ['3'] },
      { campo: 'hijos', max: 2 },
    ])
  })
})
