import { endEditorDrag, peekEditorDrag } from '@4d/ide-host'
import { cn } from '@4d/ui'
import type { DragEvent as ReactDragEvent, ReactNode } from 'react'
import { useCallback, useState } from 'react'
import { addFileMentionToClineChat } from './chat-add-mention'
import {
  attachmentFromFile,
  collectDropAttachmentTargets,
  hasAttachableDrop,
  isIdeEditorDrop,
} from './chat-composer-attachments'
import { chatSessionStore } from './chat-session-store'

export function ChatDropZone({
  children,
  projectRoot,
  files,
  mentionHint,
  attachHint,
  attachErrorLabel,
}: {
  children: ReactNode
  projectRoot?: string | null
  files: Array<{ path: string; name: string }>
  mentionHint: string
  attachHint: string
  attachErrorLabel: string
}) {
  const [dropActive, setDropActive] = useState(false)
  const [dropHintKind, setDropHintKind] = useState<'mention' | 'attach'>('mention')
  const [attachError, setAttachError] = useState<string | null>(null)

  const handleDragOver = useCallback((event: ReactDragEvent<HTMLDivElement>) => {
    if (!hasAttachableDrop(event.dataTransfer) && !peekEditorDrag()) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDropHintKind(isIdeEditorDrop(event.dataTransfer, peekEditorDrag()) ? 'mention' : 'attach')
    setDropActive(true)
  }, [])

  const handleDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      setDropActive(false)
      const targets = collectDropAttachmentTargets(event.dataTransfer, {
        fallbackIdeDrag: peekEditorDrag(),
      })
      if (targets.length === 0) return
      event.preventDefault()
      endEditorDrag()
      void (async () => {
        setAttachError(null)
        for (const target of targets) {
          if (target.kind === 'file') {
            try {
              const attachment = await attachmentFromFile(target.file)
              chatSessionStore.addComposerAttachment(attachment)
            } catch (error) {
              setAttachError(error instanceof Error ? error.message : String(error))
              break
            }
            continue
          }
          if (
            !addFileMentionToClineChat({
              path: target.path,
              projectRoot,
              files,
            })
          ) {
            setAttachError(attachErrorLabel)
          }
        }
      })()
    },
    [attachErrorLabel, files, projectRoot]
  )

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: chat panel drop target for tab mentions and file attachments
    <div
      className={cn(
        'relative flex min-h-0 flex-1 flex-col',
        dropActive && 'bg-primary/5 ring-2 ring-primary/20 ring-inset'
      )}
      onDragEnter={() => setDropActive(true)}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        setDropActive(false)
      }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {dropActive ? (
        <p className="pointer-events-none absolute inset-x-3 top-2 z-30 rounded-md bg-background/90 px-2 py-1 text-[10px] text-primary shadow-sm">
          {dropHintKind === 'mention' ? mentionHint : attachHint}
        </p>
      ) : null}
      {attachError ? (
        <p className="shrink-0 px-2 pt-1 text-[10px] text-destructive" role="alert">
          {attachError}
        </p>
      ) : null}
      {children}
    </div>
  )
}
