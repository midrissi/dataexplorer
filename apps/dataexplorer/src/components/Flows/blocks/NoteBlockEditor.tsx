import { TextPreviewPanel } from '~/components/HttpClient/TextPreviewPanel'
import { useTranslation } from '~/i18n'
import type { FlowBlockEditorProps } from '~/lib/flows/blocks/types'

const NOTE_PREVIEW_MODES = ['code', 'markdown'] as const

/** Markdown note body — Monaco source + Markdown preview (shared TextPreviewPanel). */
export function NoteBlockEditor({ nodeId, config, onChange }: FlowBlockEditorProps) {
  const { t } = useTranslation()
  const text = typeof config.text === 'string' ? config.text : ''

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <p className="shrink-0 text-[10px] text-muted-foreground leading-snug">
        {t('flows.noteMarkdownHint')}
      </p>
      <TextPreviewPanel
        text={text}
        initialMode="markdown"
        language="markdown"
        modes={NOTE_PREVIEW_MODES}
        path={`inmemory://flow-note/${nodeId}.md`}
        onChange={(next) => onChange({ ...config, text: next })}
        className="min-h-48 flex-1 rounded-md"
      />
    </div>
  )
}
