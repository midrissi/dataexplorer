import { entityKeyOf, entityLabel } from './entity-label'
import { parseRelationValue } from './parse-relation'
import { relatedDataclassName, relationKindFromSchema } from './related-dataclass'
import {
  edgeId,
  entityNodeId,
  nullNodeId,
  type RelationsDocument,
  type RelationsEdge,
  type RelationsNode,
} from './relations-document'
import type { OrbitSchema, OrbitSchemaAttribute } from './types'

function schemaRelatedEntityAttrs(schema?: OrbitSchema): OrbitSchemaAttribute[] {
  if (!schema) return []
  return schema.attributes.filter((attr) => relationKindFromSchema(attr) === 'relatedEntity')
}

function isEmptyRelatedEntity(value: unknown, parsedKey: string | null | undefined): boolean {
  if (value == null) return true
  if (parsedKey == null || parsedKey === '' || parsedKey === '0') return true
  return false
}

/**
 * Build the first-hop Relations document: center entity + many-to-one links only
 * (including null / empty relations). One-to-many rings are omitted.
 */
export function buildRelationsDocument(input: {
  entity: Record<string, unknown>
  dataclassName: string
  schema?: OrbitSchema
}): RelationsDocument {
  const { entity, dataclassName, schema } = input
  const key = entityKeyOf(entity)
  const identifying = (schema?.attributes ?? []).filter((a) => a.identifying).map((a) => a.name)
  const rootId = entityNodeId(dataclassName, key)
  const nodes: Record<string, RelationsNode> = {
    [rootId]: {
      id: rootId,
      kind: 'entity',
      dataclassName,
      entityKey: key,
      label: entityLabel(entity, identifying) || key,
      expanded: true,
      hidden: false,
    },
  }
  const edges: Record<string, RelationsEdge> = {}

  const attrs = schemaRelatedEntityAttrs(schema)
  const attrNames =
    attrs.length > 0
      ? attrs.map((a) => a.name)
      : Object.keys(entity).filter((name) => {
          const parsed = parseRelationValue(entity[name])
          return parsed?.kind === 'relatedEntity'
        })

  const attrByName = new Map((schema?.attributes ?? []).map((a) => [a.name, a]))

  for (const relation of attrNames) {
    const attr = attrByName.get(relation)
    const value = entity[relation]
    const parsed = parseRelationValue(value)
    const targetDataclass = relatedDataclassName(attr?.type) || dataclassName
    const foreignKey = attr?.foreignKey ?? null

    if (parsed?.kind === 'relatedEntity' && !isEmptyRelatedEntity(value, parsed.entityKey)) {
      const childKey = parsed.entityKey as string
      const childId = entityNodeId(targetDataclass, childKey)
      if (!nodes[childId]) {
        nodes[childId] = {
          id: childId,
          kind: 'entity',
          dataclassName: targetDataclass,
          entityKey: childKey,
          label: parsed.label || childKey,
          expanded: false,
          hidden: false,
        }
      }
      const eid = edgeId(rootId, relation)
      edges[eid] = {
        id: eid,
        source: rootId,
        target: childId,
        relation,
        foreignKey,
      }
      continue
    }

    // Null / empty many-to-one (schema-driven or inferred empty relatedEntity).
    if (attr && relationKindFromSchema(attr) === 'relatedEntity') {
      const nid = nullNodeId(rootId, relation)
      nodes[nid] = {
        id: nid,
        kind: 'nullRelation',
        dataclassName: targetDataclass,
        entityKey: null,
        label: relation,
        relation,
        parentNodeId: rootId,
        expanded: false,
        hidden: false,
      }
      const eid = edgeId(rootId, relation)
      edges[eid] = {
        id: eid,
        source: rootId,
        target: nid,
        relation,
        foreignKey,
      }
    }
  }

  return {
    rootId,
    nodes,
    edges,
    selectedId: rootId,
  }
}

/**
 * Merge N:1 children of `parentId` from a freshly loaded entity into the document.
 * Skips duplicate entity nodes; marks the parent expanded.
 */
export function expandRelationsNode(
  doc: RelationsDocument,
  parentId: string,
  input: {
    entity: Record<string, unknown>
    dataclassName: string
    schema?: OrbitSchema
  }
): RelationsDocument {
  const parent = doc.nodes[parentId]
  if (parent?.kind !== 'entity') return doc

  const hop = buildRelationsDocument(input)
  const nodes = { ...doc.nodes }
  const edges = { ...doc.edges }

  for (const [id, node] of Object.entries(hop.nodes)) {
    if (id === hop.rootId) continue
    if (nodes[id] && !nodes[id].hidden) continue
    // Remap null nodes that were keyed off hop.rootId to parentId.
    if (node.kind === 'nullRelation') {
      const relation = node.relation
      if (!relation) continue
      const nid = nullNodeId(parentId, relation)
      if (nodes[nid] && !nodes[nid].hidden) continue
      nodes[nid] = {
        ...node,
        id: nid,
        parentNodeId: parentId,
      }
      continue
    }
    nodes[id] = { ...node, expanded: false }
  }

  for (const edge of Object.values(hop.edges)) {
    const eid = edgeId(parentId, edge.relation)
    if (edges[eid]) continue
    const target =
      edge.target.startsWith('null:') && hop.rootId
        ? nullNodeId(parentId, edge.relation)
        : edge.target
    edges[eid] = {
      ...edge,
      id: eid,
      source: parentId,
      target,
    }
  }

  nodes[parentId] = { ...parent, expanded: true }

  return {
    ...doc,
    nodes,
    edges,
    selectedId: parentId,
  }
}

export function selectRelationsNode(
  doc: RelationsDocument,
  nodeId: string | null
): RelationsDocument {
  return { ...doc, selectedId: nodeId }
}

/** Hide a node and its outgoing subtree from the canvas (view-only). */
export function hideRelationsNode(doc: RelationsDocument, nodeId: string): RelationsDocument {
  const toHide = new Set<string>()
  const stack = [nodeId]
  while (stack.length > 0) {
    const id = stack.pop()
    if (!id || toHide.has(id)) continue
    toHide.add(id)
    for (const edge of Object.values(doc.edges)) {
      if (edge.source === id) stack.push(edge.target)
    }
  }
  const nodes = { ...doc.nodes }
  for (const id of toHide) {
    if (nodes[id]) nodes[id] = { ...nodes[id], hidden: true }
  }
  return {
    ...doc,
    nodes,
    selectedId: doc.selectedId && toHide.has(doc.selectedId) ? doc.rootId : doc.selectedId,
  }
}

/** Hide children of a node but keep the node visible; mark unexpanded. */
export function collapseRelationsNode(doc: RelationsDocument, nodeId: string): RelationsDocument {
  const childIds = Object.values(doc.edges)
    .filter((e) => e.source === nodeId)
    .map((e) => e.target)
  let next = doc
  for (const childId of childIds) {
    next = hideRelationsNode(next, childId)
  }
  const node = next.nodes[nodeId]
  if (node) {
    next = {
      ...next,
      nodes: {
        ...next.nodes,
        [nodeId]: { ...node, expanded: false },
      },
    }
  }
  return next
}

/** After unlinking, replace a linked target with a null-relation node. */
export function unlinkRelationsEdge(doc: RelationsDocument, edgeKey: string): RelationsDocument {
  const edge = doc.edges[edgeKey]
  if (!edge) return doc
  const nodes = { ...doc.nodes }
  const edges = { ...doc.edges }
  const target = nodes[edge.target]
  const nid = nullNodeId(edge.source, edge.relation)
  nodes[nid] = {
    id: nid,
    kind: 'nullRelation',
    dataclassName: target?.dataclassName ?? '',
    entityKey: null,
    label: edge.relation,
    relation: edge.relation,
    parentNodeId: edge.source,
    expanded: false,
    hidden: false,
  }
  // Hide old linked target if nothing else points at it.
  const stillLinked = Object.values(edges).some((e) => e.id !== edgeKey && e.target === edge.target)
  if (target && !stillLinked && edge.target !== doc.rootId) {
    nodes[edge.target] = { ...target, hidden: true }
  }
  edges[edgeKey] = { ...edge, target: nid }
  return {
    ...doc,
    nodes,
    edges,
    selectedId: nid,
  }
}

export function addRelationsEntityNode(
  doc: RelationsDocument,
  node: Omit<RelationsNode, 'expanded' | 'hidden' | 'kind'> & { kind?: 'entity' }
): RelationsDocument {
  const id = node.id
  return {
    ...doc,
    nodes: {
      ...doc.nodes,
      [id]: {
        ...node,
        kind: 'entity',
        expanded: false,
        hidden: false,
      },
    },
    selectedId: id,
  }
}

/**
 * Keep the selected node and its direct neighbors (any edge); hide the rest.
 * Soft view filter — does not delete data from the document.
 */
export function focusRelationsNeighborhood(
  doc: RelationsDocument,
  nodeId: string
): RelationsDocument {
  if (!doc.nodes[nodeId]) return doc
  const keep = new Set<string>([nodeId])
  for (const edge of Object.values(doc.edges)) {
    if (edge.source === nodeId) keep.add(edge.target)
    if (edge.target === nodeId) keep.add(edge.source)
  }
  const nodes = { ...doc.nodes }
  for (const id of Object.keys(nodes)) {
    const node = nodes[id]
    if (!node) continue
    nodes[id] = { ...node, hidden: !keep.has(id) }
  }
  return { ...doc, nodes, selectedId: nodeId }
}

/** Unhide every node previously soft-hidden on the canvas. */
export function revealAllRelationsNodes(doc: RelationsDocument): RelationsDocument {
  const nodes = { ...doc.nodes }
  let changed = false
  for (const id of Object.keys(nodes)) {
    const node = nodes[id]
    if (!node?.hidden) continue
    nodes[id] = { ...node, hidden: false }
    changed = true
  }
  return changed ? { ...doc, nodes } : doc
}
