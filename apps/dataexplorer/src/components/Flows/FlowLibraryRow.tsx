import { Button, Input } from '@4d/ui'
import { Check, HardDrive, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatRelativeTime, SavedListBadge, SavedListRow } from '~/components/SavedListPanel'
import { useTranslation } from '~/i18n'
import { serializeFlowDocument } from '~/lib/flows'
import type { FlowDocument } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'
import { hasTrustedFolderFs } from '~/lib/trusted-folders'
import { useFlowsStore } from '~/store/flows'
import { FlowFileSourcePopover } from './FlowFileSourcePopover'

export function FlowLibraryRow({
  flow,
  selected,
  editing,
  onOpen,
  onEdit,
  onDuplicate,
  onExport,
  onRemove,
  onSaveToFolder,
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
  onSaveToFolder?: () => void
  onSaveName: (name: string) => void
  onCancelEdit: () => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const fileSource = useFlowsStore((s) => s.fileSources[flow.id])
  const fileStatus = useFlowsStore((s) => s.fileStatus[flow.id])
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
            <span className="flex min-w-0 items-center gap-1">
              <span className="text-foreground truncate font-sans text-[11px] leading-4 font-medium">
                {flow.name}
              </span>
              {fileSource ? <FlowFileSourcePopover flowId={flow.id} className="h-4 w-4" /> : null}
            </span>
          )
        }
        primaryClassName="min-w-0"
        primaryTitle={fileStatus === 'error' ? t('flows.fileLoadFailed') : flow.name}
        meta={
          editing ? (
            <span className="flex shrink-0 items-center gap-px">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground h-5 w-5"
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
          ) : (
            <span className="flex shrink-0 items-center gap-1">
              {!mobile ? (
                <span
                  className="text-muted-foreground/80 shrink-0 text-right text-[10px] tabular-nums"
                  title={absoluteTime}
                >
                  {formatRelativeTime(new Date(flow.updatedAt).getTime())}
                </span>
              ) : null}
            </span>
          )
        }
        extraActions={
          onSaveToFolder && hasTrustedFolderFs() && !fileSource ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground h-5 w-5"
              onClick={(event) => {
                event.stopPropagation()
                onSaveToFolder()
              }}
              aria-label={t('flows.saveToTrustedFolder')}
              title={t('flows.saveToTrustedFolder')}
            >
              <HardDrive className="h-3 w-3" />
            </Button>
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
