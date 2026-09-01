import { cn } from '@4d/ui'
import { FileIcon, ImageIcon } from 'lucide-react'
import { attachmentDisplayName, isImageAttachment } from './chat-composer-attachments'
import type { ComposerAttachment } from './chat-types'

export function ChatMessageAttachments({
  attachments,
  openFileHint,
  previewHint,
  onOpenAttachment,
}: {
  attachments: ComposerAttachment[]
  openFileHint?: string
  previewHint?: string
  onOpenAttachment?: (attachment: ComposerAttachment) => void
}) {
  if (attachments.length === 0) return null

  return (
    <ul className="mt-1.5 flex flex-wrap gap-1">
      {attachments.map((item) => {
        const isImage = isImageAttachment(item)
        const thumb = isImage && item.content?.startsWith('data:image/') ? item.content : null
        const label = attachmentDisplayName(item.path)
        const interactive = Boolean(onOpenAttachment)
        const actionHint = isImage ? (previewHint ?? openFileHint) : openFileHint
        const className = cn(
          'inline-flex max-w-full items-center gap-1 rounded-sm border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px]',
          interactive &&
            'cursor-pointer transition-colors hover:border-primary/40 hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
        )

        const body = (
          <>
            {thumb ? (
              <img src={thumb} alt="" className="size-4 shrink-0 rounded-sm object-cover" />
            ) : isImage ? (
              <ImageIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden />
            ) : (
              <FileIcon className="size-3 shrink-0 text-muted-foreground" aria-hidden />
            )}
            <span className="min-w-0 truncate">{label}</span>
          </>
        )

        return (
          <li key={item.path} className="max-w-full">
            {interactive ? (
              <button
                type="button"
                className={className}
                title={actionHint ? `${actionHint}: ${label}` : label}
                aria-label={actionHint ? `${actionHint}: ${label}` : label}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  onOpenAttachment?.(item)
                }}
              >
                {body}
              </button>
            ) : (
              <span className={className} title={item.path}>
                {body}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
