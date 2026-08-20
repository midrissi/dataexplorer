import { getFlowBlock } from '~/lib/flows/blocks'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { FlowHttpNodeEditor } from '../FlowHttpNodeEditor'
import { FlowMethodNodeEditor } from '../FlowMethodNodeEditor'
import { AiBlockEditor } from './AiBlockEditor'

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
  if (attached) return
  attached = true

  const method = getFlowBlock('method')
  if (method) method.ConfigEditor = MethodConfigEditor

  const http = getFlowBlock('http')
  if (http) http.ConfigEditor = HttpConfigEditor

  const ai = getFlowBlock('ai')
  if (ai) ai.ConfigEditor = AiBlockEditor
}
