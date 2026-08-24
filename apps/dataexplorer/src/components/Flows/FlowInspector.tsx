import {
  Button,
  cn,
  Input,
  ScrollArea,
  SegmentedControl,
  type SegmentedControlOption,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  useConfirm,
} from '@4d/ui'
import { CodeEditor } from '@4d/ui/code-editor'
import { Box, Cable, Copy, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { JsonTreePreview } from '~/components/Console/ObjectTree'
import { EmptyPanel } from '~/components/EmptyPanel'
import { EntityForm, type EntityFormHandle } from '~/components/EntityForm'
import { SearchableDataclassSelect } from '~/components/MethodExecutor/SearchableDataclassSelect'
import { useMethodCatalog } from '~/components/MethodExecutor/useMethodCatalog'
import { TrustedFileTemplateField } from '~/components/TrustedFolders/TrustedFileTemplateField'
import { useTranslation } from '~/i18n'
import { entityFormRecordsEqual } from '~/lib/entity-form-field-mode'
import { EVALUATE_EXTRALIB } from '~/lib/flows'
import { getFlowBlock, isExecutableFlowNodeType } from '~/lib/flows/blocks'
import { csvOutputPorts } from '~/lib/flows/csv-config'
import { duplicateFlowNode } from '~/lib/flows/duplicate-node'
import { FLOW_NODE_ACCENT, FLOW_NODE_ICONS, flowNodeTypeLabelKey } from '~/lib/flows/node-meta'
import {
  BLOCK_ID_RE,
  defaultPortsForType,
  renameNodeId,
  validateBlockId,
  withErrorOutputPort,
} from '~/lib/flows/ports'
import { purgeOutputPorts } from '~/lib/flows/purge-config'
import { queryOutputPorts } from '~/lib/flows/query-config'
import type {
  CsvImportConfig,
  FlowDocument,
  FlowEdge,
  FlowNode,
  FlowPort,
  GenerateZipSpec,
  PurgeConfig,
  QueryConfig,
} from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { useFlowRun } from '~/store/flows'
import { useCodeEditorPrefs, useUpdateCodeEditorPrefs } from '~/store/settings'
import { attachFlowBlockEditors } from './blocks/attach-editors'
import { NoteBlockEditor } from './blocks/NoteBlockEditor'
import { SetBlockEditor } from './blocks/SetBlockEditor'
import { FlowJsonObjectEditor } from './FlowCodeEditor'
import { FlowHttpNodeEditor } from './FlowHttpNodeEditor'
import { FlowInspectorEdge } from './FlowInspectorEdge'
import { FlowInspectorPortList } from './FlowInspectorPortList'
import {
  FlowInspectorField,
  FlowInspectorSection,
  inspectorControlClass,
} from './FlowInspectorSection'
import { FlowMethodNodeEditor } from './FlowMethodNodeEditor'
import { FlowNumberOrTemplateField } from './FlowNumberOrTemplateField'

attachFlowBlockEditors()

type InspectorPane = 'block' | 'ports' | 'config'

const EMPTY_ENTITY_FIELDS: Record<string, unknown> = {}

function persistNodeFields(
  current: Record<string, unknown>,
  next: Record<string, unknown>,
  patchConfig: (partial: Record<string, unknown>) => void
) {
  if (entityFormRecordsEqual(current, next)) return
  patchConfig({ fields: next })
}

function DataclassField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation()
  const catalog = useMethodCatalog()
  return (
    <SearchableDataclassSelect
      value={value}
      dataClasses={catalog.dataClasses}
      argumentName={t('flows.dataClass')}
      onChange={onChange}
    />
  )
}

function GenerateZipFields({
  node,
  patchConfig,
}: {
  node: FlowNode
  patchConfig: (partial: Record<string, unknown>) => void
}) {
  const { t } = useTranslation()
  const zip = Array.isArray(node.data.config.zip) ? (node.data.config.zip as GenerateZipSpec[]) : []

  const setZip = (next: GenerateZipSpec[]) => patchConfig({ zip: next })

  return (
    <div className="space-y-1.5">
      <p className="font-medium text-[10px] text-muted-foreground">{t('flows.generateZip')}</p>
      <p className="text-[10px] text-muted-foreground/80 leading-snug">
        {t('flows.generateZipHint')}
      </p>
      {zip.map((row, index) => (
        <div
          key={row.id ?? `${row.field}|${row.from}|${row.attr ?? 'ID'}`}
          className="flex flex-col gap-1 rounded-md border border-border/60 p-1.5"
        >
          <Input
            className={cn('font-mono', inspectorControlClass())}
            placeholder={t('flows.generateZipField')}
            value={row.field}
            onChange={(e) => {
              const next = zip.map((item, i) =>
                i === index ? { ...item, field: e.target.value } : item
              )
              setZip(next)
            }}
          />
          <Input
            className={cn('font-mono', inspectorControlClass())}
            placeholder={t('flows.generateZipFrom')}
            value={row.from}
            onChange={(e) => {
              const next = zip.map((item, i) =>
                i === index ? { ...item, from: e.target.value } : item
              )
              setZip(next)
            }}
          />
          <div className="flex gap-1">
            <Input
              className={cn('font-mono', inspectorControlClass())}
              placeholder={t('flows.generateZipAttr')}
              value={row.attr ?? ''}
              onChange={(e) => {
                const next = zip.map((item, i) =>
                  i === index ? { ...item, attr: e.target.value || undefined } : item
                )
                setZip(next)
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2"
              onClick={() => setZip(zip.filter((_, i) => i !== index))}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className={cn(isMobileShell() ? 'min-h-10 text-sm' : 'h-7 text-xs')}
        onClick={() =>
          setZip([...zip, { id: crypto.randomUUID(), field: '', from: '', attr: 'ID' }])
        }
      >
        <Plus className="mr-1 h-3 w-3" />
        {t('flows.generateZipAdd')}
      </Button>
    </div>
  )
}

function EntityFieldsConfig({
  node,
  mode,
  patchConfig,
}: {
  node: FlowNode
  mode: 'create' | 'edit'
  patchConfig: (partial: Record<string, unknown>) => void
}) {
  const { t } = useTranslation()
  const formRef = useRef<EntityFormHandle>(null)
  const dataClass = String(node.data.config.dataClass ?? '')
  const fields =
    (node.data.config.fields as Record<string, unknown> | undefined) ?? EMPTY_ENTITY_FIELDS
  const showCount = node.type === 'generate'
  const showKey = node.type === 'update'

  return (
    <div className="space-y-2">
      <DataclassField value={dataClass} onChange={(v) => patchConfig({ dataClass: v })} />
      {showKey ? (
        <Input
          className={cn('font-mono', inspectorControlClass())}
          placeholder={t('flows.entityKey')}
          value={String(node.data.config.key ?? '')}
          onChange={(e) => patchConfig({ key: e.target.value })}
        />
      ) : null}
      {showCount ? (
        <FlowNumberOrTemplateField
          key={node.id}
          id={`flow-${node.id}-count`}
          label={t('flows.generateCount')}
          hint={t('flows.generateCountHint')}
          placeholder="10"
          value={node.data.config.count as number | string | undefined}
          onChange={(count) => patchConfig({ count })}
        />
      ) : null}
      {showCount ? <GenerateZipFields node={node} patchConfig={patchConfig} /> : null}
      {dataClass ? (
        <>
          <EntityForm
            key={`${dataClass}-${node.id}`}
            ref={formRef}
            dataclassName={dataClass}
            initialData={fields}
            mode={mode}
            entityId={showKey ? String(node.data.config.key ?? '') : null}
            scrollHeight="220px"
            fieldIdPrefix={`flow-${node.id}`}
            onValuesChange={(data) => persistNodeFields(fields, data, patchConfig)}
            onSubmit={async (data) => {
              persistNodeFields(fields, data, patchConfig)
            }}
            showError
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className={cn(isMobileShell() ? 'min-h-10 text-sm' : 'h-7 text-xs')}
            onClick={() => {
              const data = formRef.current?.getFormData()
              if (data) persistNodeFields(fields, data, patchConfig)
            }}
          >
            {t('flows.applyFields')}
          </Button>
        </>
      ) : null}
    </div>
  )
}

export function FlowInspector({
  node,
  edge,
  document,
  onChange,
  onDocumentChange,
  onDeleteNode,
  onDeleteEdge,
  onSelectNode,
  layout = 'rail',
}: {
  node: FlowNode | null
  edge?: FlowEdge | null
  document: FlowDocument | null
  onChange: (node: FlowNode) => void
  onDocumentChange: (doc: FlowDocument) => void
  onDeleteNode?: (nodeId: string) => void
  onDeleteEdge?: (edgeId: string) => void
  onSelectNode?: (nodeId: string) => void
  layout?: 'rail' | 'dock'
}) {
  const { t } = useTranslation()
  const { confirm, ConfirmDialog } = useConfirm()
  const prefs = useCodeEditorPrefs()
  const updatePrefs = useUpdateCodeEditorPrefs()
  const run = useFlowRun()
  const [idError, setIdError] = useState<string | null>(null)
  const [pane, setPane] = useState<InspectorPane>('config')
  const mobile = isMobileShell()

  const isDock = layout === 'dock'
  const fillSections = isDock && !mobile
  const hideSectionHeader = isDock && mobile

  if (edge && document && onDeleteEdge) {
    return (
      <FlowInspectorEdge
        edge={edge}
        document={document}
        layout={layout}
        onDelete={onDeleteEdge}
        onSelectNode={onSelectNode}
      />
    )
  }

  if (!node || !document) {
    return (
      <div
        className={cn(
          'flex h-full min-h-0 flex-col bg-muted/10 p-2',
          !isDock && 'w-72 shrink-0 border-l'
        )}
      >
        <EmptyPanel
          icon={Box}
          badgeTone="muted"
          title={t('flows.inspector')}
          description={t('flows.selectHint')}
          ghost="none"
          bordered
          size="sm"
          className="min-h-0 flex-1"
        />
      </div>
    )
  }

  const defaults = defaultPortsForType(node.type)
  const inputs = node.data.inputs?.length ? node.data.inputs : defaults.inputs
  const outputs = node.data.outputs?.length ? node.data.outputs : defaults.outputs
  const lastResult = run?.flowId === document.id ? run.nodeOutputs[node.id] : undefined
  const blockDef = getFlowBlock(node.type)
  // Prefer live registry editor; fall back so HMR can't leave note/set config blank.
  const ConfigEditor =
    blockDef?.ConfigEditor ??
    (node.type === 'note' ? NoteBlockEditor : node.type === 'set' ? SetBlockEditor : undefined)
  const portsMode =
    blockDef?.portsMode ??
    (node.type === 'note' ? 'none' : node.type === 'evaluate' ? 'full' : 'fixed')
  const TypeIcon = FLOW_NODE_ICONS[node.type]
  const typeAccent = FLOW_NODE_ACCENT[node.type]
  const typeLabel = t(flowNodeTypeLabelKey(node.type))

  const patchData = (partial: Partial<FlowNode['data']>) => {
    onChange({ ...node, data: { ...node.data, ...partial } })
  }

  const patchConfig = (partial: Record<string, unknown>) => {
    onChange({
      ...node,
      data: { ...node.data, config: { ...node.data.config, ...partial } },
    })
  }

  const replaceConfig = (next: Record<string, unknown>) => {
    onChange({
      ...node,
      data: { ...node.data, config: next },
    })
  }

  const sanitizePorts = (ports: FlowPort[]): FlowPort[] => {
    const seen = new Set<string>()
    const out: FlowPort[] = []
    for (const p of ports) {
      const name = p.name.trim()
      if (!name || !BLOCK_ID_RE.test(name) || seen.has(name)) continue
      seen.add(name)
      out.push({ name, label: p.label })
    }
    return out
  }

  const idErrorMessage =
    idError === 'empty'
      ? t('flows.blockIdEmpty')
      : idError === 'invalid'
        ? t('flows.blockIdInvalid')
        : idError === 'reserved'
          ? t('flows.blockIdReserved')
          : idError === 'duplicate'
            ? t('flows.blockIdDuplicate')
            : null

  const meta = (
    <FlowInspectorSection
      icon={Box}
      title={t('flows.block')}
      fill={fillSections}
      hideHeader={hideSectionHeader}
      bodyClassName={fillSections ? 'gap-2 overflow-y-auto' : 'space-y-2'}
      badge={
        hideSectionHeader ? undefined : (
          <span className="inline-flex items-center gap-1">
            <TypeIcon className="h-2.5 w-2.5" aria-hidden />
            {typeLabel}
          </span>
        )
      }
    >
      <div className={cn('flex items-center gap-2 rounded px-2 py-1.5', typeAccent.chip)}>
        <TypeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate font-medium text-[11px]">
            {node.data.name?.trim() || typeLabel}
          </div>
          <div className="truncate font-mono text-[10px] text-muted-foreground/80">{node.id}</div>
        </div>
      </div>

      <FlowInspectorField
        label={t('flows.blockId')}
        hint={idErrorMessage ? undefined : t('flows.blockIdHint')}
        error={idErrorMessage}
      >
        <Input
          className={cn('font-mono', inspectorControlClass())}
          defaultValue={node.id}
          key={node.id}
          onBlur={(e) => {
            const next = e.target.value.trim()
            if (next === node.id) {
              setIdError(null)
              return
            }
            const err = validateBlockId(next, document, node.id)
            if (err) {
              setIdError(err)
              e.target.value = node.id
              return
            }
            setIdError(null)
            const renamed = renameNodeId(document, node.id, next)
            onSelectNode?.(next)
            onDocumentChange(renamed)
          }}
        />
      </FlowInspectorField>

      <FlowInspectorField label={t('flows.name')}>
        <Input
          className={inspectorControlClass()}
          value={node.data.name}
          onChange={(e) => patchData({ name: e.target.value })}
        />
      </FlowInspectorField>

      {isExecutableFlowNodeType(node.type) ? (
        <div className={cn('grid grid-cols-2 gap-x-3 gap-y-1', mobile && 'gap-y-2')}>
          <div
            className={cn('flex items-center justify-between gap-2 py-0.5', mobile && 'min-h-11')}
          >
            <span className="text-[11px]" id={`flow-node-disabled-${node.id}`}>
              {t('flows.disabled')}
            </span>
            <Switch
              checked={Boolean(node.data.disabled)}
              onCheckedChange={(v) => patchData({ disabled: v })}
              aria-labelledby={`flow-node-disabled-${node.id}`}
            />
          </div>
          <div
            className={cn('flex items-center justify-between gap-2 py-0.5', mobile && 'min-h-11')}
          >
            <span className="text-[11px]" id={`flow-node-breakpoint-${node.id}`}>
              {t('flows.breakpoint')}
            </span>
            <Switch
              checked={Boolean(node.data.breakpoint)}
              onCheckedChange={(v) => patchData({ breakpoint: v })}
              aria-labelledby={`flow-node-breakpoint-${node.id}`}
            />
          </div>
        </div>
      ) : null}

      {node.type !== 'manual' && node.type !== 'end' ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            'w-full justify-start',
            mobile ? 'min-h-10 px-2 text-sm' : 'h-7 px-1.5 text-[11px]'
          )}
          onClick={() => {
            const result = duplicateFlowNode(document, node.id)
            if (!result) return
            onSelectNode?.(result.nodeId)
            onDocumentChange(result.document)
          }}
        >
          <Copy className="mr-1.5 h-3 w-3" />
          {t('flows.duplicateNode')}
        </Button>
      ) : null}

      {onDeleteNode && node.type !== 'manual' && node.type !== 'end' ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            'w-full justify-start text-destructive hover:bg-destructive/10',
            mobile ? 'min-h-10 px-2 text-sm' : 'h-7 px-1.5 text-[11px]'
          )}
          onClick={() => {
            void (async () => {
              const name = node.data.name?.trim() || typeLabel
              const ok = await confirm({
                title: t('flows.deleteNodeConfirmTitle'),
                description: t('flows.deleteNodeConfirmDescription', { name }),
                confirmText: t('flows.deleteNode'),
                cancelText: t('common.cancel'),
                variant: 'destructive',
              })
              if (!ok) return
              onDeleteNode(node.id)
            })()
          }}
        >
          <Trash2 className="mr-1.5 h-3 w-3" />
          {t('flows.deleteNode')}
        </Button>
      ) : null}
    </FlowInspectorSection>
  )

  const portsEditableInputs = portsMode === 'inputs' || portsMode === 'full'
  const portsEditableOutputs = portsMode === 'outputs' || portsMode === 'full'

  const ports =
    portsMode === 'none' ? null : (
      <FlowInspectorSection
        icon={Cable}
        title={t('flows.portsSection')}
        fill={fillSections}
        hideHeader={hideSectionHeader}
        badge={hideSectionHeader ? undefined : inputs.length + outputs.length}
        bodyClassName={cn('space-y-2', fillSections && 'overflow-y-auto')}
      >
        <FlowInspectorPortList
          label={t('flows.inputs')}
          kind="input"
          ports={inputs}
          editable={portsEditableInputs}
          onChange={(next) => patchData({ inputs: sanitizePorts(next) })}
        />
        <div className="border-border/40 border-t" />
        <FlowInspectorPortList
          label={t('flows.outputs')}
          kind="output"
          ports={outputs}
          editable={portsEditableOutputs}
          onChange={(next) => patchData({ outputs: sanitizePorts(next) })}
        />
        {portsEditableInputs || portsEditableOutputs ? (
          <p className="text-[10px] text-muted-foreground/80 leading-snug">
            {t('flows.portAccessHint')}
          </p>
        ) : (
          <p className="text-[10px] text-muted-foreground/80 leading-snug">
            {t('flows.portsFixedHint')}
          </p>
        )}
      </FlowInspectorSection>
    )

  // Evaluate / note fill the dock pane with an internal editor scroll; form-style
  // ConfigEditors (csv, query, purge, …) must scroll on the section body or long lists clip.
  const configFillsEditor =
    fillSections && (node.type === 'evaluate' || node.type === 'note' || node.type === 'set')
  const config = (
    <FlowInspectorSection
      icon={SlidersHorizontal}
      title={t('flows.config')}
      fill={fillSections}
      hideHeader={hideSectionHeader}
      badge={
        hideSectionHeader ? undefined : (
          <span className="inline-flex items-center gap-1 normal-case">
            <TypeIcon className="h-2.5 w-2.5" aria-hidden />
            {typeLabel}
          </span>
        )
      }
      bodyClassName={cn(
        'space-y-2',
        fillSections &&
          (configFillsEditor ? 'min-h-0 gap-2 overflow-hidden' : 'min-h-0 gap-2 overflow-y-auto')
      )}
    >
      {ConfigEditor ? (
        <div
          className={cn(
            isDock && configFillsEditor && 'flex min-h-0 flex-1 flex-col overflow-hidden',
            'min-w-0'
          )}
        >
          <ConfigEditor
            nodeId={node.id}
            config={
              node.type === 'note' &&
              !(typeof node.data.config.text === 'string' && node.data.config.text.trim()) &&
              node.data.notes
                ? { ...node.data.config, text: node.data.notes }
                : node.data.config
            }
            onChange={(next) => {
              if (node.type === 'note') {
                const text = typeof next.text === 'string' ? next.text : ''
                onChange({
                  ...node,
                  data: { ...node.data, config: next, notes: text },
                })
                return
              }
              if (node.type === 'csv') {
                onChange({
                  ...node,
                  data: {
                    ...node.data,
                    config: next,
                    outputs: withErrorOutputPort(csvOutputPorts(next as CsvImportConfig)),
                  },
                })
                return
              }
              if (node.type === 'query') {
                onChange({
                  ...node,
                  data: {
                    ...node.data,
                    config: next,
                    outputs: withErrorOutputPort(queryOutputPorts(next as QueryConfig)),
                  },
                })
                return
              }
              if (node.type === 'purge') {
                onChange({
                  ...node,
                  data: {
                    ...node.data,
                    config: next,
                    outputs: withErrorOutputPort(purgeOutputPorts(next as PurgeConfig)),
                  },
                })
                return
              }
              replaceConfig(next)
            }}
          />
        </div>
      ) : null}
      {!ConfigEditor && node.type === 'evaluate' ? (
        <div className={cn('space-y-1', isDock && 'flex min-h-0 flex-1 flex-col')}>
          <p className="shrink-0 text-[10px] text-muted-foreground leading-snug">
            {t('flows.evaluateHint')}
          </p>
          <div
            className={cn(
              'overflow-hidden rounded border border-border/50',
              isDock ? 'min-h-0 flex-1' : 'h-44'
            )}
          >
            <CodeEditor
              language="typescript"
              value={String(node.data.config.code ?? '')}
              onChange={(v) => patchConfig({ code: v })}
              editorPrefs={prefs}
              onEditorPrefsChange={updatePrefs}
              path={`inmemory://flow-evaluate/${node.id}.ts`}
              height={isDock ? '100%' : 176}
              showLineNumbers
              toolbar
              padding={{ top: 8, bottom: 48 }}
              onMount={(_editor, monaco) => {
                try {
                  const ts = (
                    monaco.languages as unknown as {
                      typescript?: {
                        typescriptDefaults: {
                          addExtraLib: (content: string, filePath?: string) => void
                        }
                      }
                    }
                  ).typescript
                  ts?.typescriptDefaults.addExtraLib(
                    EVALUATE_EXTRALIB,
                    'inmemory://flow-evaluate/globals.d.ts'
                  )
                } catch {
                  /* ignore */
                }
              }}
            />
          </div>
        </div>
      ) : null}
      {!ConfigEditor && node.type === 'if' ? (
        <FlowInspectorField label={t('flows.expression')}>
          <Input
            className={cn('font-mono', inspectorControlClass())}
            value={String(node.data.config.expression ?? '')}
            onChange={(e) => patchConfig({ expression: e.target.value })}
            placeholder={t('flows.expression')}
          />
        </FlowInspectorField>
      ) : null}
      {!ConfigEditor && node.type === 'repeatEach' ? (
        <FlowNumberOrTemplateField
          key={node.id}
          id={`flow-${node.id}-repeat-each`}
          label={t('flows.repeatEachCount')}
          hint={t('flows.repeatEachCountHint')}
          placeholder="{{$faker.number.int | between:10,50}}"
          value={node.data.config.count as number | string | undefined}
          onChange={(count) => patchConfig({ count })}
        />
      ) : null}
      {!ConfigEditor && node.type === 'delay' ? (
        <FlowInspectorField label={t('flows.delayMs')}>
          <Input
            className={inspectorControlClass()}
            value={String(node.data.config.ms ?? 0)}
            onChange={(e) => patchConfig({ ms: e.target.value })}
            placeholder={t('flows.delayMs')}
          />
        </FlowInspectorField>
      ) : null}
      {!ConfigEditor && node.type === 'for' ? (
        <FlowInspectorField label={t('flows.forSource')} hint={t('flows.forSourceHint')}>
          <Input
            className={cn('font-mono', inspectorControlClass())}
            value={String(node.data.config.source ?? '')}
            onChange={(e) => patchConfig({ source: e.target.value })}
            placeholder="3 | [1,2] | {{…}}"
          />
        </FlowInspectorField>
      ) : null}
      {!ConfigEditor && node.type === 'log' ? (
        <div className="space-y-2">
          <FlowInspectorField label={t('flows.logLevel')}>
            <Select
              value={String(node.data.config.level ?? 'info')}
              onValueChange={(v) => patchConfig({ level: v })}
            >
              <SelectTrigger className={cn('w-full', inspectorControlClass())}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="debug">{t('flows.logLevelDebug')}</SelectItem>
                <SelectItem value="info">{t('flows.logLevelInfo')}</SelectItem>
                <SelectItem value="warn">{t('flows.logLevelWarn')}</SelectItem>
                <SelectItem value="error">{t('flows.logLevelError')}</SelectItem>
              </SelectContent>
            </Select>
          </FlowInspectorField>
          <FlowInspectorField label={t('flows.logMessage')}>
            <Input
              className={inspectorControlClass()}
              value={String(node.data.config.message ?? '')}
              onChange={(e) => patchConfig({ message: e.target.value })}
              placeholder={t('flows.logMessage')}
            />
          </FlowInspectorField>
        </div>
      ) : null}
      {!ConfigEditor && node.type === 'file' ? (
        <div className="space-y-2">
          <TrustedFileTemplateField
            value={String(node.data.config.template ?? '')}
            onChange={(v) => patchConfig({ template: v })}
          />
          <FlowInspectorField label={t('flows.fileTemplate')}>
            <Input
              className={inspectorControlClass()}
              placeholder="mode: text | json | csv | list | bytes"
              value={String(node.data.config.mode ?? 'text')}
              onChange={(e) => patchConfig({ mode: e.target.value })}
            />
          </FlowInspectorField>
        </div>
      ) : null}
      {!ConfigEditor && node.type === 'method' ? (
        <FlowMethodNodeEditor
          nodeId={node.id}
          config={node.data.config}
          onChange={(next) => replaceConfig(next as Record<string, unknown>)}
        />
      ) : null}
      {!ConfigEditor && node.type === 'http' ? (
        <FlowHttpNodeEditor
          nodeId={node.id}
          config={node.data.config}
          onChange={(next) => replaceConfig(next as Record<string, unknown>)}
        />
      ) : null}
      {!ConfigEditor && (node.type === 'create' || node.type === 'generate') ? (
        <EntityFieldsConfig node={node} mode="create" patchConfig={patchConfig} />
      ) : null}
      {!ConfigEditor && node.type === 'update' ? (
        <EntityFieldsConfig node={node} mode="edit" patchConfig={patchConfig} />
      ) : null}
      {!ConfigEditor && (node.type === 'manual' || node.type === 'end') ? (
        <p className="text-[10px] text-muted-foreground">
          {t('flows.nodeType')}: {typeLabel}
        </p>
      ) : null}
      {!ConfigEditor &&
      ![
        'evaluate',
        'if',
        'delay',
        'repeatEach',
        'for',
        'log',
        'file',
        'method',
        'http',
        'create',
        'generate',
        'update',
        'query',
        'purge',
        'csv',
        'set',
        'manual',
        'end',
        'note',
      ].includes(node.type) ? (
        <FlowInspectorField label={t('flows.config')}>
          <FlowJsonObjectEditor
            height={isDock ? 220 : 160}
            path={`inmemory://flow-config/${node.id}.json`}
            value={(node.data.config ?? {}) as Record<string, unknown>}
            onValidChange={(next) => replaceConfig(next)}
          />
        </FlowInspectorField>
      ) : null}
      {lastResult !== undefined ? (
        <div className="shrink-0 space-y-1 border-border/40 border-t pt-2">
          <span className="font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
            {t('flows.lastResult')}
          </span>
          <JsonTreePreview
            value={lastResult}
            className="h-auto max-h-48 overflow-hidden rounded border border-border/50 bg-muted/15"
            contentClassName="max-h-40"
          />
        </div>
      ) : null}
    </FlowInspectorSection>
  )

  if (isDock) {
    const activePane: InspectorPane = pane === 'ports' && !ports ? 'config' : pane
    const paneOptions: SegmentedControlOption<InspectorPane>[] = [
      { value: 'block', icon: Box, label: t('flows.block') },
      ...(ports ? [{ value: 'ports' as const, icon: Cable, label: t('flows.portsSection') }] : []),
      { value: 'config', icon: SlidersHorizontal, label: t('flows.config') },
    ]
    const paneClass = (id: InspectorPane) =>
      cn('flex min-h-0 flex-1 flex-col overflow-hidden', activePane !== id && 'hidden')
    const paneScroll =
      'min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-2 [-webkit-overflow-scrolling:touch]'

    if (mobile) {
      return (
        <>
          <ConfirmDialog />
          <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <div className="shrink-0 border-border/60 border-b px-2 py-1.5">
              <SegmentedControl
                value={activePane}
                options={paneOptions}
                onValueChange={setPane}
                fullWidth
                size="md"
                aria-label={t('flows.inspector')}
              />
            </div>
            <section
              className={paneClass('block')}
              hidden={activePane !== 'block'}
              aria-label={t('flows.block')}
            >
              <div className={paneScroll}>{meta}</div>
            </section>
            {ports ? (
              <section
                className={paneClass('ports')}
                hidden={activePane !== 'ports'}
                aria-label={t('flows.portsSection')}
              >
                <div className={paneScroll}>{ports}</div>
              </section>
            ) : null}
            <section
              className={paneClass('config')}
              hidden={activePane !== 'config'}
              aria-label={t('flows.config')}
            >
              <div className={paneScroll}>{config}</div>
            </section>
          </div>
        </>
      )
    }

    return (
      <>
        <ConfirmDialog />
        <div
          className={cn(
            'grid h-full min-h-0 gap-2 p-2',
            ports
              ? 'md:grid-cols-[minmax(220px,260px)_minmax(200px,240px)_minmax(0,1fr)]'
              : 'md:grid-cols-[minmax(220px,280px)_minmax(0,1fr)]'
          )}
        >
          {meta}
          {ports}
          {config}
        </div>
      </>
    )
  }

  return (
    <div className="flex h-full min-h-0 w-72 shrink-0 flex-col border-l bg-muted/10">
      <ConfirmDialog />
      <div className="flex h-7 items-center gap-1.5 border-border/50 border-b bg-muted/20 px-2">
        <SlidersHorizontal className="h-3 w-3 text-muted-foreground" aria-hidden />
        <span className="font-medium text-[11px]">{t('flows.inspector')}</span>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-2 p-2">
          {meta}
          {ports}
          {config}
        </div>
      </ScrollArea>
    </div>
  )
}
