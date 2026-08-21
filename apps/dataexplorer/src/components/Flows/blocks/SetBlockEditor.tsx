import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'
import { FlowCodeEditor, usePublishedTextDraft } from '../FlowCodeEditor'
import { FlowInspectorField } from '../FlowInspectorSection'
import { parseSetEditorRaw, serializeSetConfig } from '../set-editor'

/** Assignments JSON editor — local draft; format only via the editor toolbar. */
export function SetBlockEditor({ nodeId, config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const serialized = serializeSetConfig(config)
  const { draft, setDraft, publish } = usePublishedTextDraft(serialized)

  return (
    <FlowInspectorField
      label={t('flows.setAssignments')}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <FlowCodeEditor
        className="min-h-48 flex-1"
        language="json"
        height="100%"
        path={`inmemory://flow-set/${nodeId}.json`}
        value={draft}
        onChange={(raw) => {
          setDraft(raw)
          const next = parseSetEditorRaw(raw)
          publish(next.published)
          onChange({ ...config, ...next.patch })
        }}
      />
    </FlowInspectorField>
  )
}
