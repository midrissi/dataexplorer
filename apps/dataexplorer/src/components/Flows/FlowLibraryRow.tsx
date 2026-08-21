import { Button, Input } from '@4d/ui'
import { Check, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatRelativeTime, SavedListBadge, SavedListRow } from '~/components/SavedListPanel'
import { useTranslation } from '~/i18n'
import { serializeFlowDocument } from '~/lib/flows'
import type { FlowDocument } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'

export function FlowLibraryRow({
  flow,
  selected,
  editing,
  onOpen,
  onEdit,
  onDuplicate,
  onExport,
  onRemove,
  onSaveName,
  onCancelEdit,
}: {
  flow: FlowDocument
  selected: boolean
  editing: boolean
  onOpen: () => void
  onEdit: () => void
  onDuplicate: () => void
  onExport: () => void
  onRemove: () => void
  onSaveName: (name: string) => void
  onCancelEdit: () => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(flow.name)
  const absoluteTime = new Date(flow.updatedAt).toLocaleString()

  useEffect(() => {
    if (!editing) return
    setName(flow.name)
    nameRef.current?.focus()
    nameRef.current?.select()
  }, [editing, flow.name])

  return (
    <div className={selected ? 'bg-sidebar-accent/45' : undefined}>
      <SavedListRow
        editing={editing}
        accentClassName={selected ? 'bg-primary' : undefined}
        badge={
          <SavedListBadge className="text-muted-foreground normal-case">
            {flow.nodes.length}
          </SavedListBadge>
        }
        primary={
          editing ? (
            <Input
              ref={nameRef}
              size="inline"
              value={name}
              aria-label={t('flows.rename')}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  onSaveName(name)
                }
                if (e.key === 'Escape') {
                  e.preventDefault()
                  onCancelEdit()
                }
              }}
            />
          ) : (
            <span className="truncate font-medium font-sans text-[11px] text-foreground leading-4">
              {flow.name}
            </span>
          )
        }
        primaryClassName="min-w-0"
        primaryTitle={flow.name}
        meta={
          editing ? (
            <span className="flex shrink-0 items-center gap-px">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-5 w-5 text-muted-foreground"
                onClick={onCancelEdit}
                aria-label={t('common.cancel')}
              >
                <X className="h-3 w-3" />
              </Button>
              <Button
                type="button"
                size="icon"
                className="h-5 w-5"
                onClick={() => onSaveName(name)}
                aria-label={t('common.save')}
              >
                <Check className="h-3 w-3" />
              </Button>
            </span>
          ) : !mobile ? (
            <span
              className="shrink-0 text-right text-[10px] text-muted-foreground/80 tabular-nums"
              title={absoluteTime}
            >
              {formatRelativeTime(new Date(flow.updatedAt).getTime())}
            </span>
          ) : null
        }
        onEdit={onEdit}
        editLabel={t('flows.rename')}
        onDuplicate={onDuplicate}
        duplicateLabel={t('flows.duplicate')}
        copyJsonValue={serializeFlowDocument(flow)}
        copyJsonLabel={t('flows.copyJson')}
        copyJsonCopiedLabel={t('common.copied')}
        onExport={onExport}
        exportLabel={t('flows.export')}
        onRemove={onRemove}
        removeLabel={t('flows.delete')}
        removeMode="trash"
        onOpen={() => onOpen()}
      />
    </div>
  )
}
