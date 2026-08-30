import type { ExtensionContext } from '@4d/ide-extension-api'
import type { LspClient } from '@4d/ide-protocol'
import type { PermissionType } from '../roles/document'

export type ClassMethodInfo = {
  name: string
  exposed: boolean
}

export type ClassInfo = {
  name: string
  singleton: boolean
  methods: ClassMethodInfo[]
}

export type CatalogResourceOption = {
  applyTo: string
  type: PermissionType
  label: string
}

export type ProjectCatalog = {
  classes: ClassInfo[]
  singletons: ClassInfo[]
  resources: CatalogResourceOption[]
}

/** Minimal shape of the LSP `database/catalog` response (datasources.ICatalog). */
export type LspDatabaseCatalog = {
  methods?: Array<{ name?: string; applyTo?: string; exposed?: boolean }>
  dataClasses?: Array<{
    name?: string
    className?: string
    attributes?: Array<{ name?: string }>
    methods?: Array<{ name?: string; applyTo?: string; exposed?: boolean }>
  }>
  singletons?: Array<{
    name?: string
    methods?: Array<{ name?: string; exposed?: boolean }>
  }>
}

export type CatalogErrorCode =
  | 'no-project'
  | 'lsp-unavailable'
  | 'method-not-found'
  | 'request-failed'

export type LoadCatalogResult =
  | { ok: true; catalog: ProjectCatalog }
  | { ok: false; catalog: ProjectCatalog; errorCode: CatalogErrorCode; errorDetail?: string }

export function emptyCatalog(): ProjectCatalog {
  return {
    classes: [],
    singletons: [],
    resources: [{ applyTo: 'ds', type: 'datastore', label: 'ds' }],
  }
}

const LSP_READY_ATTEMPTS = 120 // 120 × 250ms ≈ 30s — tool4d often starts after project open
const LSP_READY_INTERVAL_MS = 250

function toFileUri(path: string): string {
  if (path.startsWith('file://')) return path
  const normalized = path.replace(/\\/g, '/')
  const encoded = normalized
    .split('/')
    .map((segment, index) =>
      index === 0 && segment.includes(':') ? segment : encodeURIComponent(segment)
    )
    .join('/')
  return `file://${encoded.startsWith('/') ? '' : '/'}${encoded}`
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function methodPermissionType(applyTo: string | undefined): PermissionType {
  switch (applyTo) {
    case 'entityCollection':
      return 'entityselMethod'
    case 'dataClass':
      return 'dataclassMethod'
    case 'dataStore':
      return 'dsMethod'
    case 'entity':
      return 'entityMethod'
    default:
      return 'method'
  }
}

/**
 * Map LSP `database/catalog` payload into picker options for roles / HTTP handlers.
 * Mirrors tools/extensions (roles-editor privilege search) resource coverage.
 */
export function projectCatalogFromLsp(raw: LspDatabaseCatalog | null | undefined): ProjectCatalog {
  const catalog = emptyCatalog()
  if (!raw || typeof raw !== 'object') return catalog

  for (const method of raw.methods ?? []) {
    if (!method?.name) continue
    const applyTo = `ds.${method.name}`
    catalog.resources.push({
      applyTo,
      type: 'dsMethod',
      label: applyTo,
    })
  }

  for (const dc of raw.dataClasses ?? []) {
    const name = dc?.name?.trim()
    if (!name) continue
    catalog.resources.push({ applyTo: name, type: 'dataclass', label: name })

    for (const attr of dc.attributes ?? []) {
      if (!attr?.name) continue
      const applyTo = `${name}.${attr.name}`
      catalog.resources.push({ applyTo, type: 'attribute', label: applyTo })
    }

    for (const method of dc.methods ?? []) {
      if (!method?.name) continue
      const applyTo = `${name}.${method.name}`
      catalog.resources.push({
        applyTo,
        type: methodPermissionType(method.applyTo),
        label: applyTo,
      })
    }
  }

  for (const singleton of raw.singletons ?? []) {
    const name = singleton?.name?.trim()
    if (!name) continue
    const methods: ClassMethodInfo[] = []
    const seen = new Set<string>()
    catalog.resources.push({ applyTo: name, type: 'singleton', label: name })
    for (const method of singleton.methods ?? []) {
      if (!method?.name || seen.has(method.name)) continue
      seen.add(method.name)
      methods.push({ name: method.name, exposed: Boolean(method.exposed) })
      const applyTo = `${name}.${method.name}`
      catalog.resources.push({
        applyTo,
        type: 'singletonMethod',
        label: applyTo,
      })
    }
    const classInfo: ClassInfo = { name, singleton: true, methods }
    catalog.singletons.push(classInfo)
    catalog.classes.push(classInfo)
  }

  catalog.classes.sort((a, b) => a.name.localeCompare(b.name))
  catalog.singletons.sort((a, b) => a.name.localeCompare(b.name))
  return catalog
}

export function classifyCatalogError(error: unknown): {
  errorCode: CatalogErrorCode
  errorDetail?: string
} {
  const message = error instanceof Error ? error.message : String(error ?? '')
  const normalized = message.trim()
  if (/-32601|method not found|LSP error -32601/i.test(normalized)) {
    return { errorCode: 'method-not-found', errorDetail: normalized || undefined }
  }
  if (/timed out|not connected|unavailable|no client/i.test(normalized)) {
    return { errorCode: 'lsp-unavailable', errorDetail: normalized || undefined }
  }
  return {
    errorCode: 'request-failed',
    errorDetail: normalized || undefined,
  }
}

/**
 * Poll until `4d.lsp` exposes a healthy client (`getClient` is null while connecting).
 */
export async function waitForLspClient(
  ctx: ExtensionContext,
  options?: { timeoutMs?: number; intervalMs?: number }
): Promise<LspClient | null> {
  const intervalMs = options?.intervalMs ?? LSP_READY_INTERVAL_MS
  const timeoutMs = options?.timeoutMs ?? LSP_READY_ATTEMPTS * LSP_READY_INTERVAL_MS
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const client = ctx.lsp.getClientForLanguage('4d') as LspClient | null
    if (client) return client
    if (Date.now() >= deadline) return null
    await sleep(intervalMs)
  }
}

/**
 * Fetch project catalog via LSP `database/catalog`
 * (same channel as tools/extensions CoreEditorProvider → 4d-analyzer).
 * Always waits for the language server to become healthy before requesting.
 */
export async function loadProjectCatalog(
  ctx: ExtensionContext,
  options?: { lspTimeoutMs?: number }
): Promise<LoadCatalogResult> {
  const info = ctx.project.getInfo()
  if (!info) {
    return { ok: false, catalog: emptyCatalog(), errorCode: 'no-project' }
  }

  try {
    const client = await waitForLspClient(ctx, { timeoutMs: options?.lspTimeoutMs })
    if (!client) {
      return { ok: false, catalog: emptyCatalog(), errorCode: 'lsp-unavailable' }
    }

    const catalogUri = toFileUri(`${info.sourcesPath}/catalog.4DCatalog`)
    const raw = (await client.sendCommand(
      'database/catalog',
      catalogUri
    )) as LspDatabaseCatalog | null
    return { ok: true, catalog: projectCatalogFromLsp(raw) }
  } catch (error) {
    const classified = classifyCatalogError(error)
    return {
      ok: false,
      catalog: emptyCatalog(),
      errorCode: classified.errorCode,
      errorDetail: classified.errorDetail,
    }
  }
}
