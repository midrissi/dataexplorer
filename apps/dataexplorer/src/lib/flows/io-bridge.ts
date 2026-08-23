import { parseWrapperText } from '~/components/MethodExecutor/parse-wrapper-text'
import { serializeRuntimeParams } from '~/components/MethodExecutor/serialize-params'
import { api } from '~/lib/api'
import { getActiveEnvMap } from '~/lib/env/runtime'
import { executeHttpRequest } from '~/lib/http-client'
import { keyValuePairsToRecord } from '~/lib/key-value-pairs'
import {
  findTrustedFolder,
  hasTrustedFolderFs,
  listTrustedDir,
  resolveTrustedFile,
} from '~/lib/trusted-folders'
import { useTrustedFoldersStore } from '~/store/trusted-folders'
import { stampEntitiesWithDataclass } from './entity-selection'
import { httpConfigToDraft } from './http-config'
import { methodConfigToSeed } from './method-config'
import type { FlowIoKind, FlowIoRequest, FlowIoResponse, MethodConfig } from './types'

function folders() {
  return useTrustedFoldersStore.getState().getFolders()
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

async function fileToPayload(
  file: File,
  mode: 'file' | 'text' | 'json' | 'bytes'
): Promise<unknown> {
  if (mode === 'file') {
    return { name: file.name, type: file.type, size: file.size, handle: 'local-file' }
  }
  if (mode === 'bytes') {
    const buf = new Uint8Array(await file.arrayBuffer())
    return {
      name: file.name,
      type: file.type,
      bytes: Array.from(buf.slice(0, Math.min(buf.length, 256_000))),
      truncated: buf.length > 256_000,
    }
  }
  const text = await file.text()
  if (mode === 'json') {
    try {
      return JSON.parse(text)
    } catch {
      return { name: file.name, text, parseError: true }
    }
  }
  return { name: file.name, type: file.type, text }
}

export async function handleFlowIo(request: FlowIoRequest): Promise<FlowIoResponse> {
  const { id, kind, payload } = request
  try {
    const result = await dispatch(kind, payload)
    return { id, ok: true, result }
  } catch (err) {
    return {
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}

async function dispatch(kind: FlowIoKind, payload: Record<string, unknown>): Promise<unknown> {
  switch (kind) {
    case 'method': {
      const cfg = payload as unknown as MethodConfig
      // Runner may pass pre-resolved seed fields; rebuild from config for safety.
      const seed = methodConfigToSeed(cfg)
      const argumentsList = seed.arguments ?? []
      let wrapper: Record<string, unknown> | undefined
      if (seed.wrapperEnabled && seed.wrapperText?.trim()) {
        wrapper = parseWrapperText(seed.wrapperText)
      }
      const useGetRequest = Boolean(seed.useGet) && wrapper === undefined
      const requestHeaders = keyValuePairsToRecord(seed.headers ?? [])
      const requestQuery = keyValuePairsToRecord(seed.queryParams ?? [])
      const params =
        argumentsList.length > 0
          ? serializeRuntimeParams(argumentsList)
          : Array.isArray(cfg.args)
            ? cfg.args
            : []
      const result = await api.callMethod({
        scope: seed.scope,
        methodName: seed.methodName,
        dataClass: seed.dataClass,
        singletonName: seed.singletonName,
        key: seed.key,
        entitySetId: seed.entitySetId,
        filter: seed.entitySetId?.trim() ? undefined : seed.filter,
        orderby: seed.entitySetId?.trim() ? undefined : seed.orderby,
        allowedOnHTTPGET: useGetRequest,
        params,
        wrapper,
        createEntitySet: false,
        headers: Object.keys(requestHeaders).length > 0 ? requestHeaders : undefined,
        query: Object.keys(requestQuery).length > 0 ? requestQuery : undefined,
      })
      return result.body ?? result
    }
    case 'awaitJob': {
      const singleton = String(payload.singleton ?? '')
      const statusFn = String(payload.statusFn ?? 'status')
      const pollMs = Number(payload.pollMs) || 500
      const until = String(payload.until ?? 'idle')
      const started = Date.now()
      const maxMs = 60 * 60 * 1000
      while (Date.now() - started < maxMs) {
        const result = await api.callMethod({
          scope: 'singleton',
          singletonName: singleton,
          methodName: statusFn,
          params: [],
          createEntitySet: false,
        })
        const status = (result.body ?? result) as {
          running?: boolean
          task?: string
          progress?: number
          subTask?: string
        }
        const running = Boolean(status?.running)
        if (until === 'idle' && !running) return status
        if (until === 'done' && !running && status?.task === 'idle') return status
        await new Promise((r) => setTimeout(r, pollMs))
      }
      throw new Error('awaitJob timed out')
    }
    case 'http': {
      const draft = httpConfigToDraft(payload)
      const response = await executeHttpRequest(draft)
      return {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        body: response.bodyJson ?? response.bodyText,
        durationMs: response.durationMs,
      }
    }
    case 'create': {
      const dataClass = String(payload.dataClass ?? '')
      const entitiesRaw = payload.entities
      if (Array.isArray(entitiesRaw)) {
        const rows = entitiesRaw.filter(
          (row): row is Record<string, unknown> =>
            row != null && typeof row === 'object' && !Array.isArray(row)
        )
        if (rows.length === 0) {
          return { dataclass: dataClass, created: true, count: 0, entities: [] }
        }
        return api.createManyEntities(dataClass, rows, {
          skipMedia: Boolean(payload.skipMedia),
        })
      }
      const fields = (payload.fields as Record<string, unknown>) ?? {}
      const count = Math.max(1, Number(payload.count) || 1)
      if (count === 1) {
        return api.createEntity(dataClass, fields)
      }
      return api.createManyEntities(dataClass, [], {
        template: fields,
        count,
        skipMedia: Boolean(payload.skipMedia),
      })
    }
    case 'update': {
      const dataClass = String(payload.dataClass ?? '')
      const key = String(payload.key ?? '')
      const fields = (payload.fields as Record<string, unknown>) ?? {}
      if (!dataClass || !key) throw new Error('update requires dataClass and key')
      return api.updateEntity(dataClass, key, fields)
    }
    case 'purge': {
      const modeRaw = String(payload.mode ?? '')
      const mode =
        modeRaw === 'query' || modeRaw === 'entitySet' || modeRaw === 'all'
          ? modeRaw
          : String(payload.entitySetId ?? '').trim()
            ? 'entitySet'
            : String(payload.filter ?? '').trim()
              ? 'query'
              : 'all'
      const fromList = Array.isArray(payload.dataClasses)
        ? payload.dataClasses.map((n) => String(n ?? '').trim()).filter(Boolean)
        : []
      const legacy = String(payload.dataClass ?? '').trim()
      const dataClasses = [...new Set(fromList.length > 0 ? fromList : legacy ? [legacy] : [])]
      if (dataClasses.length === 0) throw new Error('purge requires at least one dataclass')

      const filter = String(payload.filter ?? '').trim()
      const entitySetId = String(payload.entitySetId ?? '').trim()

      if (mode === 'entitySet') {
        if (!entitySetId) throw new Error('purge entitySet mode requires entitySetId')
        if (dataClasses.length > 1) {
          throw new Error('purge by entity set supports a single dataclass')
        }
      }
      if (mode === 'query' && !filter) {
        throw new Error('purge query mode requires a filter')
      }

      const results = await Promise.all(
        dataClasses.map(async (dataClass) => {
          const result =
            mode === 'entitySet'
              ? await api.deleteManyEntities(dataClass, { entitySetId })
              : mode === 'query'
                ? await api.deleteManyEntities(dataClass, { filter })
                : await api.deleteManyEntities(dataClass)
          return result
        })
      )
      let total = 0
      for (const result of results) {
        total += Number((result as { count?: number })?.count) || 0
      }
      return {
        mode,
        dataClasses,
        deleted: true,
        count: total,
        results,
      }
    }
    case 'query': {
      const dataClass = String(payload.dataClass ?? '')
      const filter = String(payload.filter ?? '')
      const top = Number(payload.top) || 100
      const page = Number(payload.page) || 1
      const entitySetId = String(payload.entitySetId ?? '').trim() || undefined
      const result = await api.getEntities(dataClass, {
        filter: filter || undefined,
        top,
        page,
        entitySetId,
        // Prefer an entity set so `for` can page the same selection.
        createEntitySet: entitySetId ? undefined : true,
      })
      return {
        ...result,
        filter,
        entities: stampEntitiesWithDataclass(result.entities, dataClass),
        __entityModel: dataClass,
      }
    }
    case 'fetchAllEntities': {
      const dataClass = String(payload.dataClass ?? payload.dataclass ?? '').trim()
      if (!dataClass && !String(payload.entitySetId ?? '').trim()) {
        throw new Error('fetchAllEntities requires dataClass or entitySetId')
      }
      const filter = String(payload.filter ?? '').trim()
      const entitySetId = String(payload.entitySetId ?? '').trim() || undefined
      const pageSize = Number(payload.pageSize) || 200
      const limit = Number(payload.limit)
      const result = await api.fetchAllEntities({
        dataclass: dataClass || 'Unknown',
        filter: filter || undefined,
        entitySetId,
        pageSize,
        limit: Number.isFinite(limit) && limit > 0 ? limit : undefined,
      })
      return {
        ...result,
        entities: stampEntitiesWithDataclass(result.entities, result.dataclass || dataClass),
      }
    }
    case 'file': {
      if (!hasTrustedFolderFs()) {
        throw new Error('Trusted folders require the desktop app')
      }
      const template = String(payload.template ?? '')
      const mode = (payload.mode as 'file' | 'text' | 'json' | 'bytes' | 'csv') ?? 'text'
      const file = await resolveTrustedFile(template, folders())
      if (mode === 'csv') {
        const text = await file.text()
        const { parseDataInitCsvRows } = await import('./data-init-csv')
        return {
          name: file.name,
          type: file.type,
          rows: parseDataInitCsvRows(text),
        }
      }
      return fileToPayload(file, mode)
    }
    case 'csvImport': {
      if (!hasTrustedFolderFs()) {
        throw new Error('Trusted folders require the desktop app')
      }

      type CsvImportSpec = {
        port: string
        dataClass: string
        template: string
        skipIfNotEmpty: boolean
      }

      const skipMedia = payload.skipMedia !== false
      const persist = payload.persist !== false
      const existingCounts = isPlainObject(payload.existingCounts)
        ? (payload.existingCounts as Record<string, number>)
        : undefined
      const parentEntities = isPlainObject(payload.parentEntities)
        ? (payload.parentEntities as Record<string, unknown[]>)
        : undefined
      const fromList = Array.isArray(payload.imports) ? payload.imports : null
      const specs: CsvImportSpec[] = fromList
        ? fromList.map((raw, index) => {
            const item = (raw ?? {}) as Record<string, unknown>
            const dataClass = String(item.dataClass ?? '').trim()
            const template = String(item.template ?? '')
            const port = String(item.port ?? '').trim() || dataClass || `import_${index + 1}`
            return {
              port,
              dataClass,
              template,
              skipIfNotEmpty: Boolean(item.skipIfNotEmpty ?? payload.skipIfNotEmpty),
            }
          })
        : [
            {
              port: String(payload.port ?? payload.dataClass ?? 'stdout').trim(),
              dataClass: String(payload.dataClass ?? '').trim(),
              template: String(payload.template ?? ''),
              skipIfNotEmpty: Boolean(payload.skipIfNotEmpty),
            },
          ]

      for (const spec of specs) {
        if (!spec.dataClass) throw new Error('csvImport requires dataClass')
        if (!spec.template.trim()) {
          throw new Error(`csv import for ${spec.dataClass} requires a {{$files…}} template`)
        }
      }

      const {
        applyDataInitRelationsFromIndexes,
        collectDataInitRelParents,
        parseDataInitCsvRows,
        planCsvImportWaves,
        relParentIndexKey,
      } = await import('./data-init-csv')
      type DataInitRelIndex = Map<string, string>

      // Read + parse every file up front (parallel) so we can plan dependency waves.
      const prepared = await Promise.all(
        specs.map(async (spec, index) => {
          const key = `${spec.port}::${index}`
          const file = await resolveTrustedFile(spec.template, folders())
          const text = await file.text()
          const rows = parseDataInitCsvRows(text)
          const parents = collectDataInitRelParents(rows)
          return {
            key,
            spec,
            fileName: file.name,
            rows,
            dependsOn: parents.map((p) => p.dataClass),
            parents,
          }
        })
      )

      const waves = planCsvImportWaves(
        prepared.map((p) => ({
          key: p.key,
          dataClass: p.spec.dataClass,
          dependsOn: p.dependsOn,
        }))
      )

      const parentIndexCache = new Map<string, DataInitRelIndex>()
      const valuesByPort: Record<string, unknown> = {}

      const indexFromEntities = (entities: unknown[], attribute: string): DataInitRelIndex => {
        const index: DataInitRelIndex = new Map()
        for (const row of entities) {
          if (!isPlainObject(row)) continue
          const raw = row[attribute]
          if (raw == null) continue
          const entityKey = String(row.__KEY ?? row.ID ?? row.id ?? '')
          if (!entityKey) continue
          index.set(String(raw), entityKey)
        }
        return index
      }

      const seedIndexesFromEntities = (dataClass: string, entities: unknown[]) => {
        for (const entry of prepared) {
          for (const parent of entry.parents) {
            if (parent.dataClass !== dataClass) continue
            const cacheKey = relParentIndexKey(parent.dataClass, parent.attribute)
            if (parentIndexCache.has(cacheKey)) continue
            parentIndexCache.set(cacheKey, indexFromEntities(entities, parent.attribute))
          }
        }
      }

      const loadParentIndex = async (
        dataClass: string,
        attribute: string
      ): Promise<DataInitRelIndex> => {
        const cacheKey = relParentIndexKey(dataClass, attribute)
        const hit = parentIndexCache.get(cacheKey)
        if (hit) return hit
        const shadowed = parentEntities?.[dataClass]
        if (Array.isArray(shadowed)) {
          const index = indexFromEntities(shadowed, attribute)
          parentIndexCache.set(cacheKey, index)
          return index
        }
        const page = await api.fetchAllEntities({
          dataclass: dataClass,
          pageSize: 500,
          attributes: [attribute],
        })
        const index = indexFromEntities(page.entities, attribute)
        parentIndexCache.set(cacheKey, index)
        return index
      }

      const importOne = async (entry: (typeof prepared)[number]) => {
        const { spec, rows, fileName, parents } = entry
        if (spec.skipIfNotEmpty) {
          let existingCount: number
          if (existingCounts && spec.dataClass in existingCounts) {
            existingCount = Number(existingCounts[spec.dataClass]) || 0
          } else {
            const existing = await api.getEntities(spec.dataClass, {
              top: 1,
              createEntitySet: false,
            })
            existingCount = existing.pagination.total
          }
          if (existingCount > 0) {
            return {
              dataclass: spec.dataClass,
              skipped: true,
              reason: 'notEmpty',
              count: 0,
              existingCount,
              file: fileName,
            }
          }
        }

        const indexes = new Map<string, DataInitRelIndex>()
        await Promise.all(
          parents.map(async (parent) => {
            const index = await loadParentIndex(parent.dataClass, parent.attribute)
            indexes.set(relParentIndexKey(parent.dataClass, parent.attribute), index)
          })
        )

        const entities = applyDataInitRelationsFromIndexes(rows, indexes)
        if (entities.length === 0) {
          return {
            dataclass: spec.dataClass,
            created: true,
            ...(persist ? {} : { dryRun: true }),
            count: 0,
            entities: [],
            file: fileName,
          }
        }
        if (!persist) {
          const stubbed = entities.map((row, i) => {
            const key = `dry-csv-${spec.dataClass}-${i + 1}`
            return {
              ...row,
              __KEY: key,
              __DATACLASS: spec.dataClass,
              ID: row.ID ?? key,
              id: row.id ?? key,
            }
          })
          seedIndexesFromEntities(spec.dataClass, stubbed)
          return {
            dataclass: spec.dataClass,
            created: true,
            dryRun: true,
            count: stubbed.length,
            entities: stubbed,
            file: fileName,
          }
        }
        const created = await api.createManyEntities(spec.dataClass, entities, { skipMedia })
        return { ...created, file: fileName }
      }

      for (const wave of waves) {
        const waveEntries = wave.map((key) => prepared.find((p) => p.key === key) ?? null)
        const results = await Promise.all(
          waveEntries.map(async (entry) => {
            if (!entry) throw new Error('csvImport wave entry missing')
            const result = await importOne(entry)
            return { port: entry.spec.port, result }
          })
        )
        for (const row of results) valuesByPort[row.port] = row.result
      }

      if (specs.length === 1) {
        const only = specs[0]
        return valuesByPort[only?.port ?? ''] ?? Object.values(valuesByPort)[0]
      }
      return { imports: valuesByPort, ports: Object.keys(valuesByPort) }
    }
    case 'filesRead': {
      if (!hasTrustedFolderFs()) {
        throw new Error('Trusted folders require the desktop app')
      }
      const template = String(payload.template ?? '')
      const file = await resolveTrustedFile(template, folders())
      const buf = new Uint8Array(await file.arrayBuffer())
      const text = await file.text()
      return {
        name: file.name,
        type: file.type,
        text,
        bytes: Array.from(buf.slice(0, Math.min(buf.length, 256_000))),
      }
    }
    case 'filesList': {
      if (!hasTrustedFolderFs()) {
        throw new Error('Trusted folders require the desktop app')
      }
      const template = String(payload.template ?? '')
      // Folder alias listing: {{$files.alias}} or path
      const match =
        /\{\{\s*\$files\.([A-Za-z_][A-Za-z0-9_]*)(?:\/([^}|]+))?\s*(?:\|[^}]*)?\}\}/.exec(
          template.trim()
        ) ?? /^\$files\.([A-Za-z_][A-Za-z0-9_]*)(?:\/(.*))?$/.exec(template.trim())
      if (!match) {
        const file = await resolveTrustedFile(template, folders())
        return [{ name: file.name, path: file.name, kind: 'file' as const }]
      }
      const alias = match[1] ?? ''
      const folder = findTrustedFolder(folders(), alias)
      if (!folder) throw new Error(`Unknown trusted folder alias "${alias}"`)
      const rel = (match[2] ?? '').trim()
      const dirPath = rel ? `${folder.path.replace(/\/$/, '')}/${rel}` : folder.path
      const entries = await listTrustedDir(dirPath, { log: true })
      return entries.map((e) => ({
        name: e.name,
        path: e.path,
        kind: e.kind === 'directory' ? ('directory' as const) : ('file' as const),
      }))
    }
    case 'resolveTemplates': {
      // Host may enrich with env; runner already resolves most templates.
      const text = String(payload.text ?? '')
      const env = Object.fromEntries(getActiveEnvMap())
      let out = text
      for (const [k, v] of Object.entries(env)) {
        out = out.replaceAll(`{{${k}}}`, v).replaceAll(`{{env.${k}}}`, v)
      }
      return out
    }
    case 'llm': {
      const { LlmNotConfiguredError, requestLlmCompletion } = await import('@4djs/assistant/core')
      const { CLOUD_LLM_OFFLINE_ERROR, isAssistantLlmConfigured, isCloudLlmOffline } = await import(
        '~/lib/assistant-llm-configured'
      )
      if (!isAssistantLlmConfigured()) {
        throw new LlmNotConfiguredError('Configure an LLM provider in Settings to run AI blocks.')
      }
      if (isCloudLlmOffline()) {
        throw new Error(CLOUD_LLM_OFFLINE_ERROR)
      }
      const userMessage = String(payload.userMessage ?? '').trim()
      if (!userMessage) throw new Error('AI block prompt is empty')
      const systemPrompt = String(payload.systemPrompt ?? '').trim()
      const model = String(payload.model ?? '').trim() || undefined
      const completion = await requestLlmCompletion({
        messages: [{ role: 'user', content: userMessage }],
        systemPrompt: systemPrompt || undefined,
        model,
      })
      return (completion.content ?? '').trim()
    }
    default:
      throw new Error(`Unknown I/O kind: ${kind}`)
  }
}
