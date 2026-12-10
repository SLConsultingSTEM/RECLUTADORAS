import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@app/providers/useAuth'
import { isCoordinadora } from '@modules/auth/domain/roles'
import type { Proyecto } from '@modules/proyectos/domain/types'
import {
  camposCondicionables,
  condicionVacia,
  describirCondicion,
  describirSexo,
  faltan,
  faltanHombres,
  faltanMujeres,
  filaVacia,
  guardarSolicitudUseCase,
  listarSolicitudesUseCase,
  totales,
  type CampoCondicionable,
} from '@modules/solicitudes/application/solicitudUseCases'
import type {
  CondicionSolicitud,
  FilaSolicitud,
  ReclutadoraSolicitud,
} from '@modules/solicitudes/domain/types'
import { createSolicitudRepository } from '@modules/solicitudes/infrastructure/solicitudRepositoryFactory'
import { Alert } from '@shared/ui/Alert'
import { Badge } from '@shared/ui/Badge'
import { Button, IconButton } from '@shared/ui/Button'
import { EmptyState } from '@shared/ui/EmptyState'
import { Input } from '@shared/ui/Input'
import { Select } from '@shared/ui/Select'
import { SkeletonBlock } from '@shared/ui/Skeleton'
import { Textarea } from '@shared/ui/Textarea'
import { IconInbox, IconListChecks, IconPlus, IconTrash, IconUsers } from '@shared/ui/icons'
import styles from './SolicitudesPanel.module.css'

const repo = createSolicitudRepository()

function mensajeDe(err: unknown, porDefecto: string) {
  return err instanceof Error && err.message ? err.message : porDefecto
}

/** Vacío → null; si no, entero (lo que no sea número también queda null). */
function enteroONull(valor: string): number | null {
  if (valor.trim() === '') return null
  const n = Number(valor)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

function numeroOIndefinido(valor: string): number | undefined {
  if (valor.trim() === '') return undefined
  const n = Number(valor.replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}

export function SolicitudesPanel({ proyecto }: { proyecto: Proyecto }) {
  const { user } = useAuth()
  return user && isCoordinadora(user.role) ? (
    <SolicitudesEditor proyecto={proyecto} />
  ) : (
    <MiSolicitud proyecto={proyecto} />
  )
}

/* ───────────── Reclutadora: lo que le pidieron y cuánto lleva ───────────── */

function MiSolicitud({ proyecto }: { proyecto: Proyecto }) {
  const [filas, setFilas] = useState<FilaSolicitud[] | null>(null)
  const [error, setError] = useState('')
  const campos = useMemo(() => camposCondicionables(proyecto), [proyecto])

  useEffect(() => {
    // El panel se monta de nuevo con cada proyecto (key), así que arranca vacío.
    let vivo = true
    listarSolicitudesUseCase(repo, proyecto.id)
      .then((res) => vivo && setFilas(res.filas))
      .catch((err) => vivo && setError(mensajeDe(err, 'No se pudo cargar tu solicitud')))
    return () => {
      vivo = false
    }
  }, [proyecto.id])

  if (error) return <Alert tone="error" title="No se pudo cargar">{error}</Alert>
  if (!filas) return <SkeletonBlock height={220} />
  if (filas.length === 0) {
    return (
      <div className={styles.panel}>
        <EmptyState
          icon={<IconInbox size={22} />}
          title="Sin solicitud en este proyecto"
          description="La coordinadora no te ha pedido un perfil aquí: puedes registrar a cualquiera que cumpla el formulario."
        />
      </div>
    )
  }

  const t = totales(filas)
  return (
    <div className={styles.panel}>
      <header className={styles.encabezado}>
        <div>
          <h2 className={styles.titulo}>Lo que te pidieron</h2>
          <p className={styles.ayuda}>
            Solo puedes registrar personas que cumplan una de estas filas y mientras la fila tenga
            cupo. Las rechazadas no cuentan.
          </p>
        </div>
        <Badge tone={t.faltan === 0 ? 'success' : 'info'}>
          {t.registrados} de {t.pedidos} · faltan {t.faltan}
        </Badge>
      </header>

      <ol className={styles.lista}>
        {filas.map((fila, i) => (
          <FilaResumen key={fila.id || i} fila={fila} numero={i + 1} campos={campos} />
        ))}
      </ol>
    </div>
  )
}

function FilaResumen({
  fila,
  numero,
  campos,
}: {
  fila: FilaSolicitud
  numero: number
  campos: CampoCondicionable[]
}) {
  const quedan = faltan(fila)
  const h = faltanHombres(fila)
  const m = faltanMujeres(fila)
  const avance = Math.min(100, Math.round((fila.registrados / Math.max(fila.cantidad, 1)) * 100))
  const sexo = describirSexo(fila)
  return (
    <li className={styles.filaResumen}>
      <div className={styles.filaResumenTop}>
        <strong>
          Fila {numero} · {fila.ciudad || 'Cualquier ciudad'}
        </strong>
        <Badge tone={quedan === 0 ? 'success' : 'warning'} subtle>
          {quedan === 0 ? 'Completa' : `Faltan ${quedan}`}
        </Badge>
      </div>
      <div className={styles.chips}>
        <span className={styles.chip}>Cantidad: {fila.cantidad}</span>
        {sexo ? <span className={styles.chip}>Sexo: {sexo}</span> : null}
        {fila.condiciones.map((c, i) => (
          <span key={i} className={styles.chip}>
            {describirCondicion(c, campos)}
          </span>
        ))}
      </div>
      {fila.caracteristicas ? <p className={styles.caracteristicas}>{fila.caracteristicas}</p> : null}
      <div
        className={styles.barra}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={fila.cantidad}
        aria-valuenow={fila.registrados}
        aria-label={`Fila ${numero}: ${fila.registrados} de ${fila.cantidad}`}
      >
        <span style={{ width: `${avance}%` }} />
      </div>
      <p className={styles.avance}>
        {fila.registrados} de {fila.cantidad} registrados
        {h != null ? ` · faltan ${h} hombres` : ''}
        {m != null ? ` · faltan ${m} mujeres` : ''}
      </p>
    </li>
  )
}

/* ───────────── Coordinadora: filas por reclutadora ───────────── */

function SolicitudesEditor({ proyecto }: { proyecto: Proyecto }) {
  const campos = useMemo(() => camposCondicionables(proyecto), [proyecto])
  const [reclutadoras, setReclutadoras] = useState<ReclutadoraSolicitud[] | null>(null)
  const [reclutadoraId, setReclutadoraId] = useState('')
  const [filas, setFilas] = useState<FilaSolicitud[]>([])
  const [original, setOriginal] = useState('[]')
  const [cargandoFilas, setCargandoFilas] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  const cargar = useCallback(
    async (idReclutadora: string) => {
      setError('')
      setMensaje('')
      if (idReclutadora) setCargandoFilas(true)
      try {
        const res = await listarSolicitudesUseCase(repo, proyecto.id, idReclutadora || undefined)
        setReclutadoras(res.reclutadoras ?? [])
        setFilas(res.filas)
        setOriginal(JSON.stringify(res.filas))
      } catch (err) {
        setError(mensajeDe(err, 'No se pudieron cargar las solicitudes'))
        setReclutadoras((prev) => prev ?? [])
      } finally {
        setCargandoFilas(false)
      }
    },
    [proyecto.id],
  )

  // El panel se monta de nuevo con cada proyecto (key): solo hay que cargar.
  useEffect(() => {
    void cargar('')
  }, [cargar])

  const dirty = JSON.stringify(filas) !== original

  function cambiarFila(i: number, patch: Partial<FilaSolicitud>) {
    setMensaje('')
    setFilas((prev) => prev.map((f, j) => (j === i ? { ...f, ...patch } : f)))
  }

  function cambiarCondicion(i: number, k: number, patch: Partial<CondicionSolicitud>) {
    const fila = filas[i]
    if (!fila) return
    cambiarFila(i, {
      condiciones: fila.condiciones.map((c, j) => (j === k ? { ...c, ...patch } : c)),
    })
  }

  async function guardar() {
    if (!reclutadoraId) return
    setGuardando(true)
    setError('')
    setMensaje('')
    try {
      const guardadas = await guardarSolicitudUseCase(repo, proyecto.id, reclutadoraId, filas)
      setFilas(guardadas)
      setOriginal(JSON.stringify(guardadas))
      setReclutadoras((prev) =>
        (prev ?? []).map((r) => (r.id === reclutadoraId ? { ...r, filas: guardadas.length } : r)),
      )
      setMensaje(
        guardadas.length === 0
          ? 'Solicitud borrada: esta reclutadora puede registrar sin restricción.'
          : 'Solicitud guardada. Desde ya el portal solo le deja registrar lo que pide.',
      )
    } catch (err) {
      setError(mensajeDe(err, 'No se pudo guardar la solicitud'))
    } finally {
      setGuardando(false)
    }
  }

  if (reclutadoras === null) return <SkeletonBlock height={220} />

  const reclutadora = reclutadoras.find((r) => r.id === reclutadoraId)
  const ciudades = [
    { value: '', label: 'Cualquier ciudad' },
    ...proyecto.ciudadesPermitidas.map((c) => ({ value: c, label: c })),
  ]
  const t = totales(filas)

  return (
    <div className={styles.panel}>
      <header className={styles.encabezado}>
        <div>
          <h2 className={styles.titulo}>Solicitud por reclutadora</h2>
          <p className={styles.ayuda}>
            Como la hoja PERFIL REQUERIDO: cada fila dice cuántas personas, de qué ciudad, cuántos
            hombres y mujeres y qué condiciones del formulario deben cumplir. Si la reclutadora tiene
            filas, el portal no le deja registrar a quien no cumpla una fila con cupo.
          </p>
        </div>
      </header>

      <div className={styles.selector}>
        <Select
          label="Reclutadora"
          name="reclutadora"
          value={reclutadoraId}
          icon={<IconUsers size={16} />}
          onChange={(e) => {
            if (dirty && !window.confirm('Hay cambios sin guardar. ¿Cambiar de reclutadora y perderlos?')) {
              return
            }
            setReclutadoraId(e.target.value)
            void cargar(e.target.value)
          }}
          options={[
            { value: '', label: 'Escoge una reclutadora' },
            ...reclutadoras.map((r) => ({
              value: r.id,
              label: r.filas > 0 ? `${r.nombre} · ${r.filas} ${r.filas === 1 ? 'fila' : 'filas'}` : r.nombre,
            })),
          ]}
        />
      </div>

      {error ? <Alert tone="error" title="No se pudo completar">{error}</Alert> : null}
      {mensaje ? <Alert tone="success" title="Listo">{mensaje}</Alert> : null}

      {!reclutadoraId ? (
        <EmptyState
          icon={<IconUsers size={22} />}
          title="Escoge una reclutadora"
          description={
            reclutadoras.length === 0
              ? 'No hay reclutadoras activas en el portal.'
              : 'Escoge a quién le vas a pedir datos en este proyecto.'
          }
        />
      ) : cargandoFilas ? (
        <SkeletonBlock height={220} />
      ) : (
        <>
          {filas.length === 0 ? (
            <p className={styles.vacio}>
              {reclutadora?.nombre ?? 'Esta reclutadora'} no tiene solicitud en este proyecto: puede
              registrar a cualquiera. Agrega una fila para pedirle un perfil.
            </p>
          ) : (
            <p className={styles.vacio}>
              Pides {t.pedidos} en total · lleva {t.registrados} · faltan {t.faltan}.
            </p>
          )}

          <ol className={styles.lista}>
            {filas.map((fila, i) => {
              const usados = new Set(fila.condiciones.map((c) => c.campo))
              const libres = campos.filter((c) => !usados.has(c.nombreCampo))
              return (
                <li key={fila.id || `nueva-${i}`} className={styles.fila}>
                  <div className={styles.filaTop}>
                    <strong>Fila {i + 1}</strong>
                    {fila.id ? (
                      <Badge tone={faltan(fila) === 0 ? 'success' : 'info'} subtle>
                        {fila.registrados} de {fila.cantidad}
                      </Badge>
                    ) : (
                      <Badge tone="neutral" subtle>
                        Nueva
                      </Badge>
                    )}
                    <IconButton
                      label={`Quitar fila ${i + 1}`}
                      onClick={() => {
                        if (
                          fila.registrados > 0 &&
                          !window.confirm(
                            `La fila ${i + 1} ya tiene ${fila.registrados} registrados. Si la quitas dejan de contarse. ¿Quitarla?`,
                          )
                        ) {
                          return
                        }
                        setMensaje('')
                        setFilas((prev) => prev.filter((_, j) => j !== i))
                      }}
                    >
                      <IconTrash size={16} />
                    </IconButton>
                  </div>

                  <div className={styles.grid}>
                    <Select
                      label="Ciudad"
                      name={`ciudad-${i}`}
                      value={fila.ciudad}
                      options={
                        fila.ciudad && !proyecto.ciudadesPermitidas.includes(fila.ciudad)
                          ? [...ciudades, { value: fila.ciudad, label: fila.ciudad }]
                          : ciudades
                      }
                      onChange={(e) => cambiarFila(i, { ciudad: e.target.value })}
                    />
                    <Input
                      label="Cantidad"
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={String(fila.cantidad)}
                      onChange={(e) => cambiarFila(i, { cantidad: enteroONull(e.target.value) ?? 0 })}
                    />
                    <Input
                      label="Hombres"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      placeholder="Sin reparto"
                      value={fila.hombres == null ? '' : String(fila.hombres)}
                      onChange={(e) => cambiarFila(i, { hombres: enteroONull(e.target.value) })}
                    />
                    <Input
                      label="Mujeres"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      placeholder="Sin reparto"
                      value={fila.mujeres == null ? '' : String(fila.mujeres)}
                      onChange={(e) => cambiarFila(i, { mujeres: enteroONull(e.target.value) })}
                    />
                  </div>

                  <div className={styles.condiciones}>
                    {fila.condiciones.map((cond, k) => {
                      const campo = campos.find((c) => c.nombreCampo === cond.campo)
                      return (
                        <div key={cond.campo} className={styles.condicion}>
                          <div className={styles.condicionTop}>
                            <span className={styles.condicionNombre}>{campo?.etiqueta ?? cond.campo}</span>
                            <IconButton
                              variant="plain"
                              label={`Quitar condición ${campo?.etiqueta ?? cond.campo}`}
                              onClick={() =>
                                cambiarFila(i, {
                                  condiciones: fila.condiciones.filter((_, j) => j !== k),
                                })
                              }
                            >
                              <IconTrash size={14} />
                            </IconButton>
                          </div>
                          {campo?.tipo === 'select' ? (
                            <div className={styles.opciones} role="group" aria-label={campo.etiqueta}>
                              {campo.opciones.map((op) => {
                                const activa = cond.valores?.includes(op) ?? false
                                return (
                                  <button
                                    key={op}
                                    type="button"
                                    className={`${styles.opcion} ${activa ? styles.opcionActiva : ''}`}
                                    aria-pressed={activa}
                                    onClick={() =>
                                      cambiarCondicion(i, k, {
                                        valores: activa
                                          ? (cond.valores ?? []).filter((v) => v !== op)
                                          : [...(cond.valores ?? []), op],
                                      })
                                    }
                                  >
                                    {op}
                                  </button>
                                )
                              })}
                            </div>
                          ) : (
                            <div className={styles.rango}>
                              <Input
                                label={campo?.tipo === 'date' ? 'Edad mínima' : 'Mínimo'}
                                type="number"
                                value={cond.min == null ? '' : String(cond.min)}
                                onChange={(e) => cambiarCondicion(i, k, { min: numeroOIndefinido(e.target.value) })}
                              />
                              <Input
                                label={campo?.tipo === 'date' ? 'Edad máxima' : 'Máximo'}
                                type="number"
                                value={cond.max == null ? '' : String(cond.max)}
                                onChange={(e) => cambiarCondicion(i, k, { max: numeroOIndefinido(e.target.value) })}
                              />
                            </div>
                          )}
                        </div>
                      )
                    })}

                    {libres.length > 0 ? (
                      <Select
                        label="Agregar condición"
                        name={`condicion-${i}`}
                        value=""
                        onChange={(e) => {
                          const campo = campos.find((c) => c.nombreCampo === e.target.value)
                          if (campo) cambiarFila(i, { condiciones: [...fila.condiciones, condicionVacia(campo)] })
                        }}
                        options={[
                          { value: '', label: 'Escoge un dato del formulario…' },
                          ...libres.map((c) => ({
                            value: c.nombreCampo,
                            label: c.tipo === 'date' ? `${c.etiqueta} (edad)` : c.etiqueta,
                          })),
                        ]}
                      />
                    ) : campos.length === 0 ? (
                      <p className={styles.nota}>
                        El formulario de este proyecto no tiene listas, números ni fechas para filtrar.
                      </p>
                    ) : null}
                  </div>

                  <Textarea
                    label="Características"
                    rows={2}
                    placeholder="Ej.: usuarias de crema dental blanqueadora, que compren en droguería"
                    value={fila.caracteristicas}
                    onChange={(e) => cambiarFila(i, { caracteristicas: e.target.value })}
                  />
                </li>
              )
            })}
          </ol>

          <div className={styles.acciones}>
            <Button
              variant="secondary"
              icon={<IconPlus size={16} />}
              onClick={() => {
                setMensaje('')
                setFilas((prev) => [...prev, filaVacia()])
              }}
            >
              Agregar fila
            </Button>
            <Button
              icon={<IconListChecks size={16} />}
              loading={guardando}
              disabled={!dirty || guardando}
              onClick={() => void guardar()}
            >
              Guardar solicitud
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
