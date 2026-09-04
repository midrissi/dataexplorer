import { buildRelationsDocument, type OrbitSchema, type RelationsDocument } from '@4d/entity-orbit'
import { api } from '~/lib/api'

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError')
}

export function asOrbitSchema(
  schema: Awaited<ReturnType<typeof api.getDataclassSchema>>
): OrbitSchema {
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

export type LoadRelationsHopResult = {
  document: RelationsDocument
  entity: Record<string, unknown>
  schema: OrbitSchema
}

/** Load center entity + first-hop many-to-one Relations document. */
export async function loadRelationsDocument(
  dataclassName: string,
  entityKey: string,
  signal?: AbortSignal
): Promise<LoadRelationsHopResult> {
  throwIfAborted(signal)
  const [entityResult, schemaRaw] = await Promise.all([
    api.getEntity(dataclassName, entityKey),
    api.getDataclassSchema(dataclassName),
  ])
  throwIfAborted(signal)
  const schema = asOrbitSchema(schemaRaw)
  const entity = entityResult.entity as Record<string, unknown>
  return {
    entity,
    schema,
    document: buildRelationsDocument({ entity, dataclassName, schema }),
  }
}

export async function loadRelationsEntityHop(
  dataclassName: string,
  entityKey: string,
  signal?: AbortSignal
): Promise<{ entity: Record<string, unknown>; schema: OrbitSchema }> {
  throwIfAborted(signal)
  const [entityResult, schemaRaw] = await Promise.all([
    api.getEntity(dataclassName, entityKey),
    api.getDataclassSchema(dataclassName),
  ])
  throwIfAborted(signal)
  return {
    entity: entityResult.entity as Record<string, unknown>,
    schema: asOrbitSchema(schemaRaw),
  }
}
