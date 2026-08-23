import { toolResultErr, toolResultOk } from '@4djs/assistant/core'
import { type AssistantToolHandler, createAssistantToolRegistry } from '@4djs/assistant/tools'
import { flows as enFlows } from '~/i18n/locales/en/flows'
import { api } from '~/lib/api'
import { applyCatalogFieldRemap } from '~/lib/flows/ai-config-normalize'
import {
  applyFlowPatch,
  type FlowPatch,
  parseReplaceDocument,
  summarizeFlowDocument,
} from '~/lib/flows/ai-patch'
import { listPaletteBlocks } from '~/lib/flows/blocks/registry'
import { layoutFlowDocumentHorizontal } from '~/lib/flows/layout'
import type { FlowDocument } from '~/lib/flows/types'
import { filesTemplateToken } from '~/lib/trusted-folders'
import { useFlowsStore } from '~/store/flows'
import { useTrustedFoldersStore } from '~/store/trusted-folders'
import { listTrustedAliasFiles, peekTrustedCsv, TRUSTED_LIST_MAX } from './trusted'

import '~/lib/flows/blocks'

function selectedFlow(): FlowDocument | null {
  const { flows, selectedFlowId } = useFlowsStore.getState()
  if (!selectedFlowId) return null
  return flows.find((f) => f.id === selectedFlowId) ?? null
}

function commitFlow(doc: FlowDocument): FlowDocument {
  const laid = layoutFlowDocumentHorizontal(doc)
  useFlowsStore.getState().upsertFlow(laid)
  return laid
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

function blockUseCase(type: string): string {
  const nodes = enFlows.flows.nodes as Record<string, { useCase?: string }>
  return nodes[type]?.useCase ?? ''
}

type CatalogFieldNote = {
  nodeId: string
  dataClass: string
  remapped: Array<{ from: string; to: string }>
  unknown: string[]
  filled?: string[]
}

/** Remap create/generate/update field keys; for generate, fill missing catalog attrs. */
async function remapDocumentFieldsToCatalog(doc: FlowDocument): Promise<{
  document: FlowDocument
  notes: CatalogFieldNote[]
}> {
  const dataNodes = doc.nodes.filter(
    (n) => n.type === 'create' || n.type === 'generate' || n.type === 'update'
  )
  if (dataNodes.length === 0) return { document: doc, notes: [] }

  let catalog: Awaited<ReturnType<typeof api.getCatalog>>
  try {
    catalog = await api.getCatalog()
  } catch {
    return { document: doc, notes: [] }
  }

  const dcByName = new Map((catalog.dataClasses ?? []).map((dc) => [dc.name, dc]))
  const { fillCreateForeignKeysFromItem, fillGenerateFieldsFromCatalog } = await import(
    '~/lib/flows/ai-generate-fields'
  )
  const notes: CatalogFieldNote[] = []

  const nodes = doc.nodes.map((node) => {
    if (node.type !== 'create' && node.type !== 'generate' && node.type !== 'update') return node
    const config = asRecord(node.data.config)
    const dataClass = asString(config.dataClass)
    if (!dataClass) return node
    const dc = dcByName.get(dataClass)
    if (!dc) return node

    const attrs = (dc.attributes ?? []).map((a) => ({
      name: a.name,
      type: String(a.type ?? 'string'),
      kind: a.kind,
      readOnly: a.readOnly,
      autosequence: (a as { autosequence?: boolean }).autosequence,
      unique: a.unique,
      foreignKey: a.foreignKey,
    }))
    const attrNames = attrs.map((a) => a.name)
    const primaryKey = dc.key?.[0]?.name

    let nextConfig = config
    const {
      config: remappedConfig,
      remapped,
      unknown,
    } = applyCatalogFieldRemap(nextConfig, attrNames)
    nextConfig = remappedConfig

    let filled: string[] = []
    if (node.type === 'generate' || node.type === 'create') {
      let fieldsNext: Record<string, unknown> = asRecord(nextConfig.fields) ?? {}
      if (node.type === 'create') {
        const fkResult = fillCreateForeignKeysFromItem(fieldsNext, attrs)
        fieldsNext = fkResult.fields
        filled = [...fkResult.filled]
      }
      const result = fillGenerateFieldsFromCatalog(fieldsNext, attrs, primaryKey)
      fieldsNext = result.fields
      filled = [...filled, ...result.filled]
      if (filled.length > 0) {
        nextConfig = { ...nextConfig, fields: fieldsNext }
      }
    }

    if (remapped.length === 0 && unknown.length === 0 && filled.length === 0) return node
    notes.push({ nodeId: node.id, dataClass, remapped, unknown, filled })
    return {
      ...node,
      data: { ...node.data, config: nextConfig },
    }
  })

  return { document: { ...doc, nodes }, notes }
}

function formatCatalogNotes(notes: CatalogFieldNote[]): string[] {
  const lines: string[] = []
  for (const note of notes) {
    for (const r of note.remapped) {
      lines.push(`${note.nodeId} (${note.dataClass}): field "${r.from}" → "${r.to}"`)
    }
    if (note.filled && note.filled.length > 0) {
      lines.push(
        `${note.nodeId} (${note.dataClass}): filled fields from catalog: ${note.filled.join(', ')}`
      )
    }
    if (note.unknown.length > 0) {
      lines.push(
        `${note.nodeId} (${note.dataClass}): unknown fields not in catalog: ${note.unknown.join(', ')} — call @flows/dataclasses`
      )
    }
  }
  return lines
}

function buildFlowTools(): AssistantToolHandler[] {
  return [
    {
      definition: {
        name: '@flows/current',
        description:
          'Outline of the selected flow: id, name, nodes (id/type/name), edges. No configs.',
        inputSchema: { type: 'object', properties: {} },
      },
      invoke: async () => {
        const doc = selectedFlow()
        if (!doc) {
          return toolResultErr(
            'No flow selected. Ask the user to select a flow, or call @flows/create only if they explicitly want a new flow.'
          )
        }
        return toolResultOk(summarizeFlowDocument(doc))
      },
    },
    {
      definition: {
        name: '@flows/optimize-hints',
        description:
          'Scan the selected flow for slow or unoptimized patterns (for→create, create count>1, many purges, $pick vs zip). Call this when the user asks to optimize, speed up, refactor, or simplify — then rewrite with @flows/apply or @flows/replace.',
        inputSchema: { type: 'object', properties: {} },
      },
      invoke: async () => {
        const doc = selectedFlow()
        if (!doc) {
          return toolResultErr(
            'No flow selected. Ask the user to select a flow, or call @flows/create only if they explicitly want a new flow.'
          )
        }
        const { collectFlowOptimizeHints } = await import('~/lib/flows/ai-optimize-hints')
        const hints = collectFlowOptimizeHints(doc)
        const hasLoop = hints.some((h) => h.id.startsWith('loop-mutation:'))
        const onlyPick = hints.length > 0 && hints.every((h) => h.id.startsWith('pick-vs-zip:'))
        return toolResultOk({
          hintCount: hints.length,
          hints,
          next:
            hints.length === 0
              ? 'No static slow-path hints. Still prefer generate + zip/repeatEach for bulk data; inspect nodes with @flows/node if the graph looks busy.'
              : onlyPick
                ? 'These $pick generates are random FKs. Keep them unless the user asked for N children per parent (then repeatEach + zip). Do not invent extra generate nodes. If apply fails, do not say Done — fix connect ids and retry.'
                : hasLoop
                  ? 'Remove for/concatMap around create/generate. Keep occupancy logic in one evaluate that emits the full array, then one create/generate. Keep $pick for random FKs. If apply fails, retry — never claim Done after an error.'
                  : 'Rewrite the current flow (apply/replace) using generate batches, zip FKs, and repeatEach. Do not leave for→create for bulk inserts. If a write tool fails, retry; never claim Done.',
        })
      },
    },
    {
      definition: {
        name: '@flows/node',
        description: 'One node’s config and ports.',
        inputSchema: {
          type: 'object',
          properties: {
            nodeId: { type: 'string', description: 'Block id from @flows/current' },
          },
          required: ['nodeId'],
        },
      },
      invoke: async (args) => {
        const nodeId = asString(args.nodeId)
        if (!nodeId) return toolResultErr('nodeId is required')
        const doc = selectedFlow()
        if (!doc) return toolResultErr('No flow selected')
        const node = doc.nodes.find((n) => n.id === nodeId)
        if (!node) return toolResultErr(`Node not found: ${nodeId}`)
        return toolResultOk({
          id: node.id,
          type: node.type,
          name: node.data.name,
          notes: node.data.notes ?? '',
          inputs: node.data.inputs,
          outputs: node.data.outputs,
          config: node.data.config ?? {},
        })
      },
    },
    {
      definition: {
        name: '@flows/blocks',
        description:
          'Block catalog with config schemas. Omit type for the full list; pass type for one block’s recipe + defaultConfig + ports.',
        inputSchema: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              description: 'Optional block type (e.g. purge, generate, opMap).',
            },
          },
        },
      },
      invoke: async (args) => {
        const typeFilter = asString(args.type)
        const { getFlowBlockConfigSchema } = await import('~/lib/flows/ai-block-schemas')
        const { getFlowBlock } = await import('~/lib/flows/blocks/registry')
        if (typeFilter) {
          const block = getFlowBlock(typeFilter)
          if (!block) return toolResultErr(`Unknown block type: ${typeFilter}`)
          const defaultConfig = block.defaultConfig()
          const ports = block.defaultPorts()
          const schema = getFlowBlockConfigSchema(block.type, defaultConfig)
          return toolResultOk({
            type: block.type,
            category: block.category,
            portsMode: block.portsMode ?? 'fixed',
            useCase: blockUseCase(block.type),
            defaultConfig,
            defaultPorts: ports,
            configSchema: schema,
          })
        }
        const blocks = listPaletteBlocks().map((b) => {
          const defaultConfig = b.defaultConfig()
          return {
            type: b.type,
            category: b.category,
            portsMode: b.portsMode ?? 'fixed',
            useCase: blockUseCase(b.type),
            defaultConfig,
            configSchema: getFlowBlockConfigSchema(b.type, defaultConfig),
          }
        })
        return toolResultOk({
          blocks,
          hint: 'Optimize for batched REST: generate (createMany) not for→create. N children per parent → repeatEach + generate zip. Random FKs only → {{$pick|from:ds.<Class>.<Attr>}}. Follow configSchema.recipe.',
        })
      },
    },
    {
      definition: {
        name: '@flows/dataclasses',
        description:
          'REQUIRED before create/generate/update/query field names. Returns dataclass names and attribute names (+ types) from the catalog.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'Optional filter (substring, case-insensitive), e.g. Employee',
            },
          },
        },
      },
      invoke: async (args) => {
        const filter = asString(args.name)?.toLowerCase()
        const catalog = await api.getCatalog()
        const { fillGenerateFieldsFromCatalog } = await import('~/lib/flows/ai-generate-fields')
        const dataclasses = (catalog.dataClasses ?? [])
          .filter((dc) => !filter || dc.name.toLowerCase().includes(filter))
          .map((dc) => {
            const rawAttrs = dc.attributes ?? []
            const attrs = rawAttrs.map((attr) => ({
              name: attr.name,
              type: String(attr.type ?? 'string'),
              kind: attr.kind,
              readOnly: attr.readOnly ?? false,
              autosequence: (attr as { autosequence?: boolean }).autosequence ?? false,
              unique: attr.unique ?? false,
              foreignKey: attr.foreignKey,
            }))
            const primaryKey = dc.key?.[0]?.name
            const suggestedFields = fillGenerateFieldsFromCatalog({}, attrs, primaryKey).fields
            const relations = attrs
              .filter((a) => a.kind === 'relatedEntity' || a.kind === 'relatedEntities')
              .map((a) => ({
                name: a.name,
                kind: a.kind,
                relatedDataClass: a.type,
                foreignKey: a.foreignKey ?? null,
              }))
            return {
              name: dc.name,
              primaryKey: primaryKey ?? null,
              relations,
              attributes: attrs.map((attr) => ({
                name: attr.name,
                type: attr.type,
                kind: attr.kind,
                readOnly: attr.readOnly,
                autosequence: attr.autosequence,
                unique: attr.unique,
                foreignKey: attr.foreignKey,
                suggestedTemplate:
                  typeof suggestedFields[attr.name] === 'string'
                    ? suggestedFields[attr.name]
                    : undefined,
              })),
            }
          })
        return toolResultOk({
          dataclasses,
          hint: 'For generate: every suggestedTemplate attr. Random FKs: {{$pick|from:ds.<Parent>.<PkAttr>}} on a separate generate — no for. For “for each parent” only: set relations[].foreignKey to {{item.__KEY}} on create.',
        })
      },
    },
    {
      definition: {
        name: '@trusted/folders',
        description: 'Trusted-folder aliases available as {{$files.alias}}.',
        inputSchema: { type: 'object', properties: {} },
      },
      invoke: async () => {
        const aliases = useTrustedFoldersStore.getState().getAliases()
        return toolResultOk({ folders: aliases.map((alias) => ({ alias })) })
      },
    },
    {
      definition: {
        name: '@trusted/list',
        description: `File names under a trusted-folder alias (glob, max ${TRUSTED_LIST_MAX}). Desktop only.`,
        inputSchema: {
          type: 'object',
          properties: {
            alias: { type: 'string' },
            glob: { type: 'string', description: 'Optional glob, e.g. **/*.csv' },
          },
          required: ['alias'],
        },
      },
      invoke: async (args) => {
        const alias = asString(args.alias)
        if (!alias) return toolResultErr('alias is required')
        const listed = await listTrustedAliasFiles(alias, asString(args.glob))
        if ('error' in listed) return toolResultErr(listed.error)
        return toolResultOk(listed)
      },
    },
    {
      definition: {
        name: '@trusted/peek-csv',
        description:
          'CSV headers plus up to 5 rows. Pass alias+path or a {{$files.alias/file.csv}} template.',
        inputSchema: {
          type: 'object',
          properties: {
            alias: { type: 'string' },
            path: { type: 'string', description: 'Relative path inside the alias' },
            template: { type: 'string', description: '{{$files.alias/file.csv}}' },
          },
        },
      },
      invoke: async (args) => {
        const alias = asString(args.alias)
        const template =
          asString(args.template) ??
          (alias ? filesTemplateToken(alias, asString(args.path) ?? null) : undefined)
        if (!template) return toolResultErr('Provide template or alias+path')
        const peeked = await peekTrustedCsv(template)
        if ('error' in peeked) return toolResultErr(peeked.error)
        return toolResultOk({ template, ...peeked })
      },
    },
    {
      definition: {
        name: '@flows/create',
        description:
          'Create a NEW blank flow and select it. ONLY when the user explicitly asks for a new/another flow — never for “build a flow that…”. Prefer @flows/apply on the current flow.',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string' },
          },
        },
      },
      invoke: async (args) => {
        const name = asString(args.name)
        const id = useFlowsStore.getState().createFlow(name)
        const doc = selectedFlow()
        return toolResultOk({
          ok: true,
          summary: `created flow ${id}`,
          current: doc ? summarizeFlowDocument(doc) : { id, name: name ?? 'Untitled flow' },
        })
      },
    },
    {
      definition: {
        name: '@flows/apply',
        description:
          'Patch the SELECTED flow (preferred): insert, remove, connect, disconnect, setConfig. connect/remove/setConfig accept node id or display name. To append at the end, omit insert anchors or use afterNodeId/beforeNodeId "$last". To splice before the final block, use beforeNodeId "$beforeLast".',
        inputSchema: {
          type: 'object',
          properties: {
            insert: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string' },
                  id: { type: 'string' },
                  name: { type: 'string' },
                  config: { type: 'object' },
                  beforeNodeId: { type: 'string' },
                  afterNodeId: { type: 'string' },
                },
                required: ['type'],
              },
            },
            remove: { type: 'array', items: { type: 'string' } },
            connect: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  source: { type: 'string' },
                  target: { type: 'string' },
                  sourceHandle: { type: 'string' },
                  targetHandle: { type: 'string' },
                },
                required: ['source', 'target'],
              },
            },
            disconnect: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  source: { type: 'string' },
                  target: { type: 'string' },
                  sourceHandle: { type: 'string' },
                  targetHandle: { type: 'string' },
                },
                required: ['source', 'target'],
              },
            },
            setConfig: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  nodeId: { type: 'string' },
                  config: { type: 'object' },
                },
                required: ['nodeId', 'config'],
              },
            },
          },
        },
      },
      invoke: async (args) => {
        const doc = selectedFlow()
        if (!doc) {
          return toolResultErr(
            'No flow selected. Ask the user to select a flow, or call @flows/create only if they explicitly want a new flow.'
          )
        }
        const insertRaw = Array.isArray(args.insert) ? args.insert : []
        const patch: FlowPatch = {
          insert: insertRaw.map((item) => {
            const rec = asRecord(item)
            return {
              type: String(rec.type ?? ''),
              id: asString(rec.id),
              name: asString(rec.name),
              config:
                rec.config && typeof rec.config === 'object' ? asRecord(rec.config) : undefined,
              beforeNodeId: asString(rec.beforeNodeId),
              afterNodeId: asString(rec.afterNodeId),
            }
          }),
          remove: asStringArray(args.remove),
          connect: Array.isArray(args.connect)
            ? args.connect.map((item) => {
                const rec = asRecord(item)
                return {
                  source: String(rec.source ?? ''),
                  target: String(rec.target ?? ''),
                  sourceHandle: asString(rec.sourceHandle),
                  targetHandle: asString(rec.targetHandle),
                }
              })
            : undefined,
          disconnect: Array.isArray(args.disconnect)
            ? args.disconnect.map((item) => {
                const rec = asRecord(item)
                return {
                  source: String(rec.source ?? ''),
                  target: String(rec.target ?? ''),
                  sourceHandle: asString(rec.sourceHandle),
                  targetHandle: asString(rec.targetHandle),
                }
              })
            : undefined,
          setConfig: Array.isArray(args.setConfig)
            ? args.setConfig.map((item) => {
                const rec = asRecord(item)
                return { nodeId: String(rec.nodeId ?? ''), config: asRecord(rec.config) }
              })
            : undefined,
        }
        const result = applyFlowPatch(doc, patch)
        if (!result.ok) return toolResultErr(result.error)
        const remapped = await remapDocumentFieldsToCatalog(result.document)
        const committed = commitFlow(remapped.document)
        const catalogNotes = formatCatalogNotes(remapped.notes)
        return toolResultOk({
          ok: true,
          summary: [result.summary, ...catalogNotes].filter(Boolean).join('; '),
          catalogNotes: catalogNotes.length > 0 ? catalogNotes : undefined,
          current: summarizeFlowDocument(committed),
        })
      },
    },
    {
      definition: {
        name: '@flows/replace',
        description:
          'Replace the SELECTED flow’s document in place (same id). Use for a full optimize/rebuild of the current graph after @flows/optimize-hints. Prefer @flows/apply for small edits.',
        inputSchema: {
          type: 'object',
          properties: {
            document: { type: 'object', description: 'Complete flow document JSON' },
          },
          required: ['document'],
        },
      },
      invoke: async (args) => {
        const parsed = parseReplaceDocument(args.document)
        if (!parsed.ok) return toolResultErr(parsed.error)
        const selected = selectedFlow()
        const replacement = selected
          ? { ...parsed.document, id: selected.id, name: parsed.document.name || selected.name }
          : parsed.document
        const remapped = await remapDocumentFieldsToCatalog(replacement)
        const committed = commitFlow(remapped.document)
        const catalogNotes = formatCatalogNotes(remapped.notes)
        return toolResultOk({
          ok: true,
          summary: [`replaced flow ${committed.id}`, ...catalogNotes].filter(Boolean).join('; '),
          catalogNotes: catalogNotes.length > 0 ? catalogNotes : undefined,
          current: summarizeFlowDocument(committed),
        })
      },
    },
  ]
}

export const flowsAssistantToolRegistry = createAssistantToolRegistry()
for (const handler of buildFlowTools()) {
  flowsAssistantToolRegistry.register(handler)
}
