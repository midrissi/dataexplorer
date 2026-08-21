import { toolResultErr, toolResultOk } from '@4djs/assistant/core'
import { type AssistantToolHandler, createAssistantToolRegistry } from '@4djs/assistant/tools'
import { flows as enFlows } from '~/i18n/locales/en/flows'
import { api } from '~/lib/api'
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

function useCaseFor(type: string): string {
  const nodes = enFlows.flows.nodes as Record<string, { useCase?: string }>
  return nodes[type]?.useCase ?? ''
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
        if (!doc) return toolResultErr('No flow selected. Call @flows/create first.')
        return toolResultOk(summarizeFlowDocument(doc))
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
        description: 'Palette blocks: type, category, portsMode, one-line use case.',
        inputSchema: { type: 'object', properties: {} },
      },
      invoke: async () => {
        const blocks = listPaletteBlocks().map((b) => ({
          type: b.type,
          category: b.category,
          portsMode: b.portsMode ?? 'fixed',
          useCase: useCaseFor(b.type),
          defaultConfig: b.defaultConfig(),
        }))
        return toolResultOk({
          blocks,
          configNotes: {
            query:
              'Use queries[{ dataClass, filter, top }]. filter is a 4D REST string, e.g. firstname begin "M". Emits on a port named after dataClass (not stdout).',
            log: 'Use { message: "{{inputs.in}}", level }. Never {{inputs.<sourceNodeId>}}. Empty message also logs the wired input.',
            set: 'Use { assignments: [{ key, value }] }.',
          },
        })
      },
    },
    {
      definition: {
        name: '@flows/dataclasses',
        description: 'Dataclass names and attribute names from the catalog cache.',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Optional filter (substring, case-insensitive)' },
          },
        },
      },
      invoke: async (args) => {
        const filter = asString(args.name)?.toLowerCase()
        const catalog = await api.getCatalog()
        const dataclasses = (catalog.dataClasses ?? [])
          .filter((dc) => !filter || dc.name.toLowerCase().includes(filter))
          .map((dc) => ({
            name: dc.name,
            attributes: (dc.attributes ?? []).map((attr) => attr.name),
          }))
        return toolResultOk({ dataclasses })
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
        description: 'Create a blank flow and select it. Optional name.',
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
          'Structured patch on the selected flow: insert, remove, connect, disconnect, setConfig. insert.beforeNodeId may be "$last".',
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
        if (!doc) return toolResultErr('No flow selected. Call @flows/create first.')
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
        const committed = commitFlow(result.document)
        return toolResultOk({
          ok: true,
          summary: result.summary,
          current: summarizeFlowDocument(committed),
        })
      },
    },
    {
      definition: {
        name: '@flows/replace',
        description:
          'Replace the selected flow with a full document (must pass parseFlowDocument). Use for refactors.',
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
        const committed = commitFlow(replacement)
        return toolResultOk({
          ok: true,
          summary: `replaced flow ${committed.id}`,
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
