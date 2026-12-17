import { Button, cn, Input, Switch } from '@4d/ui'
import { Folder, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '~/i18n'
import { isValidTrustedFolderAlias, type TrustedFolder } from '~/lib/trusted-folders'

function TrustedFolderSidebarRow({
  folder,
  selected,
  folders,
  onSelect,
  onRemove,
  onToggleRecursive,
  onRename,
}: {
  folder: TrustedFolder
  selected: boolean
  folders: TrustedFolder[]
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onToggleRecursive: (id: string, recursive: boolean) => void
  onRename: (id: string, alias: string) => boolean
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(folder.alias)
  const [error, setError] = useState<'invalid' | 'duplicate' | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const skipBlurCommit = useRef(false)

  useEffect(() => {
    if (!editing) setDraft(folder.alias)
  }, [editing, folder.alias])

  useEffect(() => {
    if (!editing) return
    const el = inputRef.current
    if (!el) return
    el.focus()
    el.select()
  }, [editing])

  const startEdit = () => {
    setDraft(folder.alias)
    setError(null)
    setEditing(true)
  }

  const cancelEdit = () => {
    setEditing(false)
    setDraft(folder.alias)
    setError(null)
  }

  const commitEdit = () => {
    const trimmed = draft.trim()
    if (trimmed === folder.alias.trim()) {
      cancelEdit()
      return
    }
    if (!isValidTrustedFolderAlias(trimmed)) {
      setError('invalid')
      return
    }
    if (folders.some((item) => item.id !== folder.id && item.alias.trim() === trimmed)) {
      setError('duplicate')
      return
    }
    if (!onRename(folder.id, trimmed)) {
      setError('invalid')
      return
    }
    setEditing(false)
    setError(null)
  }

  return (
    <li>
      {/* Nested rename/remove/switch cannot live inside a real <button>. */}
      {/* biome-ignore lint/a11y/useSemanticElements: row selects the folder; inner controls stay buttons */}
      <div
        role="button"
        tabIndex={editing ? -1 : 0}
        aria-pressed={selected}
        aria-label={folder.alias}
        className={cn(
          'group hover:bg-muted/60 cursor-pointer rounded-md border border-transparent px-2 py-1.5',
          selected && 'border-border/70 bg-muted'
        )}
        onClick={() => {
          if (editing) return
          onSelect(folder.id)
        }}
        onDoubleClick={(e) => {
          if (editing) return
          if ((e.target as HTMLElement).closest('button, [role="switch"]')) return
          e.preventDefault()
          e.stopPropagation()
          startEdit()
        }}
        onKeyDown={(e) => {
          if (editing) return
          if (e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelect(folder.id)
          }
        }}
      >
        <div className="flex w-full min-w-0 items-start gap-2">
          <Folder className="text-primary mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="flex h-4 min-w-0 items-center">
              {editing ? (
                <Input
                  ref={inputRef}
                  className={cn(
                    'h-4 min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0',
                    'font-mono text-xs leading-4 shadow-none',
                    'focus-visible:ring-ring focus-visible:ring-1 focus-visible:ring-offset-0',
                    error && 'text-destructive'
                  )}
                  value={draft}
                  aria-label={t('trustedFolders.renameAlias')}
                  aria-invalid={error != null}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    setDraft(e.target.value)
                    setError(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      commitEdit()
                    } else if (e.key === 'Escape') {
                      e.preventDefault()
                      skipBlurCommit.current = true
                      cancelEdit()
                    }
                  }}
                  onBlur={() => {
                    if (skipBlurCommit.current) {
                      skipBlurCommit.current = false
                      return
                    }
                    commitEdit()
                  }}
                />
              ) : (
                <span
                  className="min-w-0 flex-1 truncate text-left font-mono text-xs leading-4"
                  title={folder.alias}
                >
                  {folder.alias}
                </span>
              )}
            </div>
            <span
              className="text-muted-foreground mt-0 block truncate text-[10px]"
              title={folder.path}
            >
              {folder.path}
            </span>
            {error === 'invalid' ? (
              <p className="text-destructive mt-0.5 text-[10px]">
                {t('trustedFolders.aliasInvalid')}
              </p>
            ) : null}
            {error === 'duplicate' ? (
              <p className="text-destructive mt-0.5 text-[10px]">
                {t('trustedFolders.aliasDuplicate')}
              </p>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              'text-muted-foreground h-6 w-6 shrink-0',
              editing
                ? 'invisible'
                : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
            )}
            onClick={(e) => {
              e.stopPropagation()
              onSelect(folder.id)
              startEdit()
            }}
            aria-label={t('trustedFolders.renameAlias')}
            tabIndex={editing ? -1 : undefined}
          >
            <Pencil className="h-3 w-3" />
          </Button>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 pl-5">
          <div className="text-muted-foreground flex items-center gap-1.5 text-[10px]">
            <Switch
              checked={folder.recursive}
              onCheckedChange={(checked) => onToggleRecursive(folder.id, checked === true)}
              className="scale-75"
              aria-label={t('trustedFolders.recursive')}
            />
            <span aria-hidden="true">{t('trustedFolders.recursive')}</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive h-6 w-6 opacity-0 group-hover:opacity-100"
            onClick={(e) => {
              e.stopPropagation()
              onRemove(folder.id)
            }}
            aria-label={t('trustedFolders.remove')}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </li>
  )
}

export function TrustedFolderSidebar({
  folders,
  selectedId,
  onSelect,
  onRemove,
  onToggleRecursive,
  onRename,
}: {
  folders: TrustedFolder[]
  selectedId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onToggleRecursive: (id: string, recursive: boolean) => void
  onRename: (id: string, alias: string) => boolean
}) {
  if (folders.length === 0) return null

  return (
    <ul className="flex h-full min-h-0 flex-col gap-0.5 overflow-y-auto p-1">
      {folders.map((folder) => (
        <TrustedFolderSidebarRow
          key={folder.id}
          folder={folder}
          selected={folder.id === selectedId}
          folders={folders}
          onSelect={onSelect}
          onRemove={onRemove}
          onToggleRecursive={onToggleRecursive}
          onRename={onRename}
        />
      ))}
    </ul>
  )
}
