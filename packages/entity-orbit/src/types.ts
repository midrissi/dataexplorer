export type OrbitRelationKind = 'relatedEntity' | 'relatedEntities'

export type OrbitCenter = {
  dataclassName: string
  entityKey: string
  label: string
}

export type OrbitRing = {
  id: string
  relation: string
  kind: OrbitRelationKind
  targetDataclass: string
  count: number
  entityKey?: string | null
  label?: string | null
  uri?: string | null
  entitySetId?: string | null
}

export type OrbitModel = {
  center: OrbitCenter
  rings: OrbitRing[]
}

export type OrbitSchemaAttribute = {
  name: string
  kind?: string
  behavior?: string
  type?: string
  identifying?: boolean
  foreignKey?: string
}

export type OrbitSchema = {
  dataclass: string
  attributes: OrbitSchemaAttribute[]
  key?: string
}

export type OrbitEmptyMode = 'hide' | 'spread' | 'cluster' | 'auto'

export type OrbitSelectTarget =
  | {
      type: 'center'
      dataclassName: string
      entityKey: string
    }
  | {
      type: 'relatedEntity'
      dataclassName: string
      entityKey: string
      relation: string
    }
  | {
      type: 'relatedEntities'
      dataclassName: string
      relation: string
      entitySetId: string | null
      uri: string | null
      count: number
    }
  | {
      type: 'emptyRelation'
      dataclassName: string
      relation: string
    }

export type OrbitLaidOutNode = {
  id: string
  role: 'center' | OrbitRelationKind | 'emptyCluster'
  x: number
  y: number
  ringIndex: number
  compact?: boolean
  empty?: boolean
  emptyCount?: number
  center?: OrbitCenter
  ring?: OrbitRing
}

export type OrbitLayout = {
  nodes: OrbitLaidOutNode[]
  spokes: Array<{ fromId: string; toId: string }>
  rings: Array<{ radius: number }>
  emptyRings: OrbitRing[]
  emptyMode: Exclude<OrbitEmptyMode, 'auto'>
}
