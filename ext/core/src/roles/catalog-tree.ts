import type { CatalogResourceOption, ProjectCatalog } from '../catalog/project-catalog'
import type { PermissionType } from './document'

export type CatalogTreeLeaf = {
  applyTo: string
  type: PermissionType
}

export type CatalogDataclassNode = CatalogTreeLeaf & {
  type: 'dataclass'
  attributes: CatalogTreeLeaf[]
  methods: CatalogTreeLeaf[]
}

export type CatalogSingletonNode = CatalogTreeLeaf & {
  type: 'singleton'
  methods: CatalogTreeLeaf[]
}

export type CatalogPermissionTree = {
  datastore: CatalogTreeLeaf
  dsMethods: CatalogTreeLeaf[]
  dataClasses: CatalogDataclassNode[]
  singletons: CatalogSingletonNode[]
}

export type FlatCatalogRow = {
  id: string
  applyTo: string
  type: PermissionType
  depth: number
  hasChildren: boolean
  collapsed?: boolean
  toggleId?: string
}

const METHOD_TYPES = new Set<PermissionType>([
  'method',
  'dsMethod',
  'dataclassMethod',
  'entityMethod',
  'entityselMethod',
  'singletonMethod',
])

function sortByApplyTo<T extends { applyTo: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.applyTo.localeCompare(b.applyTo))
}

/** Build hierarchical catalog from flat LSP resources. */
export function buildCatalogPermissionTree(catalog: ProjectCatalog): CatalogPermissionTree {
  const tree: CatalogPermissionTree = {
    datastore: { applyTo: 'ds', type: 'datastore' },
    dsMethods: [],
    dataClasses: [],
    singletons: [],
  }

  const dcMap = new Map<string, CatalogDataclassNode>()
  const singMap = new Map<string, CatalogSingletonNode>()

  for (const resource of catalog.resources) {
    if (resource.type === 'datastore') {
      tree.datastore = { applyTo: resource.applyTo, type: 'datastore' }
      continue
    }
    if (resource.type === 'dsMethod') {
      tree.dsMethods.push({ applyTo: resource.applyTo, type: resource.type })
      continue
    }
    if (resource.type === 'dataclass') {
      const node: CatalogDataclassNode = {
        applyTo: resource.applyTo,
        type: 'dataclass',
        attributes: [],
        methods: [],
      }
      dcMap.set(resource.applyTo, node)
      tree.dataClasses.push(node)
      continue
    }
    if (resource.type === 'singleton') {
      const node: CatalogSingletonNode = {
        applyTo: resource.applyTo,
        type: 'singleton',
        methods: [],
      }
      singMap.set(resource.applyTo, node)
      tree.singletons.push(node)
      continue
    }
    if (resource.type === 'attribute') {
      const parent = resource.applyTo.split('.')[0]
      const dc = dcMap.get(parent)
      if (dc) {
        dc.attributes.push({ applyTo: resource.applyTo, type: 'attribute' })
      }
      continue
    }
    if (METHOD_TYPES.has(resource.type)) {
      const [prefix] = resource.applyTo.split('.')
      if (prefix === 'ds') {
        tree.dsMethods.push({ applyTo: resource.applyTo, type: resource.type })
        continue
      }
      const dc = dcMap.get(prefix)
      if (dc) {
        dc.methods.push({ applyTo: resource.applyTo, type: resource.type })
        continue
      }
      const sing = singMap.get(prefix)
      if (sing) {
        sing.methods.push({ applyTo: resource.applyTo, type: resource.type })
      }
    }
  }

  tree.dsMethods = sortByApplyTo(tree.dsMethods)
  tree.dataClasses = sortByApplyTo(tree.dataClasses)
  for (const dc of tree.dataClasses) {
    dc.attributes = sortByApplyTo(dc.attributes)
    dc.methods = sortByApplyTo(dc.methods)
  }
  tree.singletons = sortByApplyTo(tree.singletons)
  for (const sing of tree.singletons) {
    sing.methods = sortByApplyTo(sing.methods)
  }

  return tree
}

/**
 * Flatten tree for display. Dataclass/singleton nodes default to collapsed
 * so large catalogs stay manageable until expanded.
 */
export function flattenCatalogPermissionTree(
  tree: CatalogPermissionTree,
  options: {
    dsCollapsed: boolean
    /** true = collapsed. Missing keys default to collapsed. */
    collapsed: Readonly<Record<string, boolean>>
  }
): FlatCatalogRow[] {
  const rows: FlatCatalogRow[] = []
  const isCollapsed = (id: string, fallback = true) => options.collapsed[id] ?? fallback

  const pushLeaf = (id: string, leaf: CatalogTreeLeaf, depth: number) => {
    rows.push({
      id,
      applyTo: leaf.applyTo,
      type: leaf.type,
      depth,
      hasChildren: false,
    })
  }

  const dsId = 'ds'
  rows.push({
    id: dsId,
    applyTo: tree.datastore.applyTo,
    type: 'datastore',
    depth: 0,
    hasChildren: tree.dsMethods.length > 0 || tree.dataClasses.length > 0,
    collapsed: options.dsCollapsed,
    toggleId: dsId,
  })

  if (!options.dsCollapsed) {
    for (const method of tree.dsMethods) {
      pushLeaf(`dsm:${method.applyTo}`, method, 1)
    }
    for (const dc of tree.dataClasses) {
      const dcId = `dc:${dc.applyTo}`
      const collapsed = isCollapsed(dcId, true)
      rows.push({
        id: dcId,
        applyTo: dc.applyTo,
        type: 'dataclass',
        depth: 1,
        hasChildren: dc.attributes.length > 0 || dc.methods.length > 0,
        collapsed,
        toggleId: dcId,
      })
      if (!collapsed) {
        for (const attr of dc.attributes) {
          pushLeaf(`dca:${attr.applyTo}`, attr, 2)
        }
        for (const method of dc.methods) {
          pushLeaf(`dcm:${method.applyTo}`, method, 2)
        }
      }
    }
  }

  for (const sing of tree.singletons) {
    const sId = `sing:${sing.applyTo}`
    const collapsed = isCollapsed(sId, true)
    rows.push({
      id: sId,
      applyTo: sing.applyTo,
      type: 'singleton',
      depth: 0,
      hasChildren: sing.methods.length > 0,
      collapsed,
      toggleId: sId,
    })
    if (!collapsed) {
      for (const method of sing.methods) {
        pushLeaf(`singm:${method.applyTo}`, method, 1)
      }
    }
  }

  return rows
}

/** Flat search over all catalog resources (no hierarchy). */
export function filterCatalogResources(
  resources: readonly CatalogResourceOption[],
  query: string
): FlatCatalogRow[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const out: FlatCatalogRow[] = []
  for (const resource of resources) {
    if (!resource.applyTo.toLowerCase().includes(q)) continue
    out.push({
      id: `search:${resource.type}:${resource.applyTo}`,
      applyTo: resource.applyTo,
      type: resource.type,
      depth: 0,
      hasChildren: false,
    })
  }
  return out
}

export function collapseAllCatalogNodes(tree: CatalogPermissionTree): {
  dsCollapsed: boolean
  collapsed: Record<string, boolean>
} {
  const collapsed: Record<string, boolean> = {}
  for (const dc of tree.dataClasses) {
    collapsed[`dc:${dc.applyTo}`] = true
  }
  for (const sing of tree.singletons) {
    collapsed[`sing:${sing.applyTo}`] = true
  }
  return { dsCollapsed: true, collapsed }
}
