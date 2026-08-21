import { getFlowBlock, listFlowBlocks } from '~/lib/flows/blocks'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { FlowHttpNodeEditor } from '../FlowHttpNodeEditor'
import { FlowMethodNodeEditor } from '../FlowMethodNodeEditor'
import { AiBlockEditor } from './AiBlockEditor'
import { CsvBlockEditor } from './CsvBlockEditor'
import { InjectBlockEditor, IntervalBlockEditor, TimestampBlockEditor } from './InputsBlockEditors'
import { NoteBlockEditor } from './NoteBlockEditor'
import { OperatorBlockEditor } from './OperatorBlockEditor'
import { PurgeBlockEditor } from './PurgeBlockEditor'
import { QueryBlockEditor } from './QueryBlockEditor'
import { SetBlockEditor } from './SetBlockEditor'
import { TimingBlockEditor } from './TimingBlockEditor'

function MethodConfigEditor({ nodeId, config, onChange }: FlowBlockEditorProps) {
  return (
    <FlowMethodNodeEditor
      nodeId={nodeId}
      config={config}
      onChange={(next) => onChange(next as Record<string, unknown>)}
    />
  )
}

function HttpConfigEditor({ nodeId, config, onChange }: FlowBlockEditorProps) {
  return (
    <FlowHttpNodeEditor
      nodeId={nodeId}
      config={config}
      onChange={(next) => onChange(next as Record<string, unknown>)}
    />
  )
}

let attached = false

/** Wire React config editors onto registered block definitions (call once at UI bootstrap). */
export function attachFlowBlockEditors(): void {
  // Always (re)assign editors so HMR / late registration still picks them up.
  const method = getFlowBlock('method')
  if (method) method.ConfigEditor = MethodConfigEditor

  const http = getFlowBlock('http')
  if (http) http.ConfigEditor = HttpConfigEditor

  const ai = getFlowBlock('ai')
  if (ai) ai.ConfigEditor = AiBlockEditor

  const note = getFlowBlock('note')
  if (note) note.ConfigEditor = NoteBlockEditor

  const set = getFlowBlock('set')
  if (set) set.ConfigEditor = SetBlockEditor

  const purge = getFlowBlock('purge')
  if (purge) purge.ConfigEditor = PurgeBlockEditor

  const csv = getFlowBlock('csv')
  if (csv) csv.ConfigEditor = CsvBlockEditor

  const query = getFlowBlock('query')
  if (query) query.ConfigEditor = QueryBlockEditor

  const timing = getFlowBlock('timing')
  if (timing) timing.ConfigEditor = TimingBlockEditor

  const inject = getFlowBlock('inject')
  if (inject) inject.ConfigEditor = InjectBlockEditor

  const interval = getFlowBlock('interval')
  if (interval) interval.ConfigEditor = IntervalBlockEditor

  const timestamp = getFlowBlock('timestamp')
  if (timestamp) timestamp.ConfigEditor = TimestampBlockEditor

  for (const block of listFlowBlocks().filter((b) => b.type.startsWith('op'))) {
    const cfg = block.defaultConfig()
    const needsEditor =
      'expression' in cfg ||
      'count' in cfg ||
      'ms' in cfg ||
      'message' in cfg ||
      'seed' in cfg ||
      'startEvery' in cfg
    if (needsEditor) block.ConfigEditor = OperatorBlockEditor
  }

  attached = true
}

/** @internal — whether editors have been wired at least once (tests / diagnostics). */
export function __flowBlockEditorsAttached(): boolean {
  return attached
}
