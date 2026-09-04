import {
  buildOrbitModel,
  type OrbitModel,
  type OrbitRing,
  type OrbitSchema,
  replaceOrbitRing,
} from '@4d/entity-orbit'
import { api } from '~/lib/api'
import { resolveOrbitEntitySetId } from '~/lib/extract-entity-set-id'

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
}

function asOrbitSchema(schema: Awaited<ReturnType<typeof api.getDataclassSchema>>): OrbitSchema {
  return {
    dataclass: schema.dataclass,
    key: schema.key,
    attributes: schema.attributes.map((attr) => ({
      name: attr.name,
      kind: attr.kind,
      behavior: attr.behavior,
      type: attr.type,
      foreignKey: attr.foreignKey,
      identifying: false,
    })),
  }
}

async function enrichRelatedEntitiesRing(
  ring: OrbitRing,
  signal?: AbortSignal
): Promise<OrbitRing> {
  if (ring.kind !== 'relatedEntities' || !ring.uri) return ring
  throwIfAborted(signal)
  const raw = await api.fetchRelated(ring.uri, {
    subEntitySet: true,
    top: 1,
    expand: ring.relation,
  })
  throwIfAborted(signal)
  const count = typeof raw.__COUNT === 'number' ? raw.__COUNT : ring.count
  const entitySetId =
    resolveOrbitEntitySetId(raw.__ENTITYSET) ?? resolveOrbitEntitySetId(ring.entitySetId)
  return { ...ring, count, entitySetId }
}

export async function loadEntityOrbit(
  dataclassName: string,
  entityKey: string,
  signal?: AbortSignal
): Promise<OrbitModel> {
  throwIfAborted(signal)
  const [entityResult, schema] = await Promise.all([
    api.getEntity(dataclassName, entityKey),
    api.getDataclassSchema(dataclassName),
  ])
  throwIfAborted(signal)

  let model = buildOrbitModel({
    entity: entityResult.entity,
    dataclassName,
    schema: asOrbitSchema(schema),
  })

  const enriched = await Promise.all(
    model.rings.map((ring) => enrichRelatedEntitiesRing(ring, signal))
  )
  for (const ring of enriched) {
    model = replaceOrbitRing(model, ring)
  }
  return model
}
