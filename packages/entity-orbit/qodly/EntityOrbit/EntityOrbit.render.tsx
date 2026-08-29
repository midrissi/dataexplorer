import { useEffect, useMemo, useState } from 'react'
import { useRenderer, useSources } from '@ws-ui/webform-editor'
import { buildOrbitModel, EntityOrbitCanvas, entityLabel, type OrbitSelectTarget } from '../../src'
import type { IEntityOrbitProps } from './EntityOrbit.config'
import { ORBIT_LABELS } from './mock-model'

function dataclassNameOf(entity: Record<string, unknown>): string {
  const name = entity.__DATACLASS ?? entity.__entityModel
  return typeof name === 'string' ? name : ''
}

export default function EntityOrbitRender(props: IEntityOrbitProps) {
  const { connect } = useRenderer()
  const {
    sources: { datasource: ds },
  } = useSources()
  const [entity, setEntity] = useState<Record<string, unknown> | null>(null)

  useEffect(() => {
    if (!ds) return
    const listener = async () => {
      const value = await ds.getValue()
      setEntity(value && typeof value === 'object' ? (value as Record<string, unknown>) : null)
    }
    void listener()
    ds.addListener('changed', listener)
    return () => ds.removeListener('changed', listener)
  }, [ds])

  const model = useMemo(() => {
    if (!entity) return null
    const built = buildOrbitModel({
      entity,
      dataclassName: dataclassNameOf(entity),
    })
    const labelAttr = props.labelAttribute?.trim()
    if (labelAttr) {
      const labeled = entityLabel(entity, [labelAttr])
      return { ...built, center: { ...built.center, label: labeled || built.center.label } }
    }
    return built
  }, [entity, props.labelAttribute])

  const handleSelect = (target: OrbitSelectTarget) => {
    const payload =
      target.type === 'center'
        ? { type: target.type, dataclassName: target.dataclassName, entityKey: target.entityKey }
        : target.type === 'relatedEntity'
          ? {
              type: target.type,
              dataclassName: target.dataclassName,
              entityKey: target.entityKey,
              relation: target.relation,
            }
          : target.type === 'emptyRelation'
            ? {
                type: target.type,
                dataclassName: target.dataclassName,
                relation: target.relation,
                count: 0,
              }
            : {
                type: target.type,
                dataclassName: target.dataclassName,
                relation: target.relation,
                count: target.count,
              }
    props.onclick?.(payload)
    const extra = (props as { onnodeclick?: (payload: typeof payload) => void }).onnodeclick
    extra?.(payload)
  }

  return (
    <div ref={connect} style={{ width: '100%', height: '100%', minHeight: 280 }}>
      {model ? (
        <EntityOrbitCanvas model={model} labels={ORBIT_LABELS} onSelect={handleSelect} />
      ) : (
        <div style={{ padding: 16, color: 'var(--eo-muted, #71717a)', fontSize: 13 }}>
          Bind an entity datasource to show its relationship orbit.
        </div>
      )}
    </div>
  )
}
