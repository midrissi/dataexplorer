import { Button, cn, ScrollArea, Switch } from '@4d/ui'
import { Folder, Trash2 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { TrustedFolder } from '~/lib/trusted-folders'

export function TrustedFolderSidebar({
  folders,
  selectedId,
  onSelect,
  onRemove,
  onToggleRecursive,
}: {
  folders: TrustedFolder[]
  selectedId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onToggleRecursive: (id: string, recursive: boolean) => void
}) {
  const { t } = useTranslation()

  if (folders.length === 0) return null

  return (
    <ScrollArea className="h-full min-h-0">
      <ul className="flex flex-col gap-0.5 p-1">
        {folders.map((folder) => {
          const selected = folder.id === selectedId
          return (
            <li key={folder.id}>
              <div
                className={cn(
                  'group rounded-md border border-transparent px-2 py-1.5 hover:bg-muted/60',
                  selected && 'border-border/70 bg-muted'
                )}
              >
                <button
                  type="button"
                  className="flex w-full min-w-0 items-start gap-2 text-left"
                  onClick={() => onSelect(folder.id)}
                >
                  <Folder
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs">{folder.alias}</span>
                    <span
                      className="block truncate text-[10px] text-muted-foreground"
                      title={folder.path}
                    >
                      {folder.path}
                    </span>
                  </span>
                </button>
                <div className="mt-1 flex items-center justify-between gap-2 pl-5">
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <Switch
                      checked={folder.recursive}
                      onCheckedChange={(checked) => onToggleRecursive(folder.id, checked === true)}
                      className="scale-75"
                      aria-label={t('trustedFolders.recursive')}
                    />
                    <span>{t('trustedFolders.recursive')}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"
                    onClick={() => onRemove(folder.id)}
                    aria-label={t('trustedFolders.remove')}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </ScrollArea>
  )
}
