/** Growing many-to-one relations graph document. */

export type RelationsNodeKind = 'entity' | 'nullRelation'

export type RelationsNode = {
  id: string
  kind: RelationsNodeKind
  dataclassName: string
  /** Set for linked entities; null for empty relations. */
  entityKey: string | null
  label: string
  /** Relation attribute on the parent (null-relation nodes and edges). */
  relation?: string
  parentNodeId?: string
  /** True after this entity’s N:1 children were loaded onto the canvas. */
  expanded: boolean
  /** Soft-removed from the canvas (not deleted from the database). */
  hidden: boolean
}

export type RelationsEdge = {
  id: string
  source: string
  target: string
  relation: string
  foreignKey: string | null
}

export type RelationsDocument = {
  rootId: string
  nodes: Record<string, RelationsNode>
  edges: Record<string, RelationsEdge>
  selectedId: string | null
}

export function entityNodeId(dataclassName: string, entityKey: string): string {
  return `entity:${dataclassName}:${entityKey}`
}

export function nullNodeId(parentId: string, relation: string): string {
  return `null:${parentId}:${relation}`
}

export function edgeId(source: string, relation: string): string {
  return `edge:${source}:${relation}`
}

export function createEmptyRelationsDocument(): RelationsDocument {
  return { rootId: '', nodes: {}, edges: {}, selectedId: null }
}

export function visibleRelationsNodes(doc: RelationsDocument): RelationsNode[] {
  return Object.values(doc.nodes).filter((n) => !n.hidden)
}

export function visibleRelationsEdges(doc: RelationsDocument): RelationsEdge[] {
  const visible = new Set(visibleRelationsNodes(doc).map((n) => n.id))
  return Object.values(doc.edges).filter((e) => visible.has(e.source) && visible.has(e.target))
}
