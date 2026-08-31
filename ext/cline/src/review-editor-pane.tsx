import type { EditorPaneProps } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import { Button } from '@4d/ui'
import { CodeDiffEditor } from '@4d/ui/code-editor'
import { useMemo, useState } from 'react'
import { getClineRuntime } from './runtime-state'
import { useClineT } from './use-cline-t'

type ReviewPayload = {
  path: string
  original: string
  proposed: string
}

function parseReviewContent(content: string): ReviewPayload | null {
  try {
    return JSON.parse(content) as ReviewPayload
  } catch {
    return null
  }
}

export function ClineReviewEditorPane({ document, onSave }: EditorPaneProps) {
  const t = useClineT()
  const payload = useMemo(() => parseReviewContent(document.content), [document.content])
  const [done, setDone] = useState(false)
  const runtime = getClineRuntime()

  if (!payload) {
    return <p className="p-3 text-[11px] text-muted-foreground">Invalid review payload</p>
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-border border-b px-2 py-1.5">
        <p className="min-w-0 flex-1 truncate font-mono text-[11px]">{payload.path}</p>
        <Button
          size="sm"
          className="h-7 text-[11px]"
          disabled={done}
          onClick={() => {
            void (async () => {
              const project = runtime?.ctx.workspace.getProject()
              if (!project || !runtime) return
              const absolute = runtime.ctx.project.resolveRelativePath(payload.path)
              if (!absolute) return
              await runtime.ctx.fs.writeTextFile(absolute, payload.proposed)
              await runtime.ctx.window.openEditor(createUri(absolute))
              setDone(true)
              await onSave()
            })()
          }}
        >
          {t('ui.acceptFile')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-[11px]"
          disabled={done}
          onClick={() => setDone(true)}
        >
          {t('ui.rejectFile')}
        </Button>
      </div>
      <div className="min-h-0 flex-1">
        <CodeDiffEditor
          original={payload.original}
          modified={payload.proposed}
          language="plaintext"
          readOnly
        />
      </div>
    </div>
  )
}
