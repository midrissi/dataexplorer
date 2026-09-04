import { entityKeyOf, entityLabel } from './entity-label'
import { parseRelationValue } from './parse-relation'
import { relatedDataclassName, relationKindFromSchema } from './related-dataclass'
import type { OrbitModel, OrbitRing, OrbitSchema, OrbitSchemaAttribute } from './types'

const SYSTEM_KEY = /^__/

export function identifyingAttributeNames(schema?: OrbitSchema): string[] {
  if (!schema) return []
  return schema.attributes.filter((attr) => attr.identifying).map((attr) => attr.name)
}

function schemaRelationAttrs(schema?: OrbitSchema): OrbitSchemaAttribute[] {
  if (!schema) return []
  return schema.attributes.filter((attr) => relationKindFromSchema(attr) != null)
}

function inferredRelationNames(entity: Record<string, unknown>, schema?: OrbitSchema): string[] {
  const fromSchema = schemaRelationAttrs(schema).map((attr) => attr.name)
  if (fromSchema.length > 0) return fromSchema
  return Object.keys(entity).filter(
    (key) => !SYSTEM_KEY.test(key) && parseRelationValue(entity[key])
  )
}

export function buildOrbitModel(input: {
  entity: Record<string, unknown>
  dataclassName: string
  schema?: OrbitSchema
}): OrbitModel {
  const { entity, dataclassName, schema } = input
  const entityKey = entityKeyOf(entity)
  const identifying = identifyingAttributeNames(schema)
  const attrByName = new Map((schema?.attributes ?? []).map((attr) => [attr.name, attr]))

  const rings: OrbitRing[] = []
  for (const name of inferredRelationNames(entity, schema)) {
    const parsed = parseRelationValue(entity[name])
    const attr = attrByName.get(name)
    const kind = (attr && relationKindFromSchema(attr)) || parsed?.kind
    if (!kind) continue

    const targetDataclass = relatedDataclassName(attr?.type) || dataclassName
    const expandedLabel =
      parsed?.kind === 'relatedEntity' && entity[name] && typeof entity[name] === 'object'
        ? entityLabel(entity[name] as Record<string, unknown>)
        : null

    rings.push({
      id: name,
      relation: name,
      kind,
      targetDataclass,
      count: parsed?.count ?? 0,
      entityKey: parsed?.entityKey ?? null,
      label: parsed?.kind === 'relatedEntity' ? (parsed.label ?? expandedLabel) : null,
      uri: parsed?.uri ?? null,
      entitySetId: parsed?.entitySetId ?? null,
    })
  }

  return {
    center: {
      dataclassName,
      entityKey,
      label: entityLabel(entity, identifying) || entityKey,
    },
    rings,
  }
}

export function replaceOrbitRing(model: OrbitModel, ring: OrbitRing): OrbitModel {
  return {
    ...model,
    rings: model.rings.map((item) => (item.id === ring.id ? ring : item)),
  }
}
