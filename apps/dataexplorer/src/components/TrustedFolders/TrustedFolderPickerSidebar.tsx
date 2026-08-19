import { Button, cn, ScrollArea } from '@4d/ui'
import { Folder, FolderPlus } from 'lucide-react'
import { FavouritePrimaryLabel, SavedListRow } from '~/components/SavedListPanel'
import { useTranslation } from '~/i18n'
import type { TrustedFolder } from '~/lib/trusted-folders'

export function TrustedFolderPickerSidebar({
  folders,
  selectedId,
  onSelect,
  onAdd,
}: {
  folders: TrustedFolder[]
  selectedId: string | null
  onSelect: (id: string) => void
  onAdd?: () => void
}) {
  const { t } = useTranslation()

  return (
    <nav
      className="flex h-full max-h-36 min-h-0 shrink-0 flex-col border-border/60 border-b bg-background md:max-h-none md:w-56 md:border-r md:border-b-0"
      aria-label={t('trustedFolders.pickerFoldersLabel')}
    >
      <div className="flex shrink-0 items-center gap-1 border-border/60 border-b bg-muted/25 px-2 py-1">
        <p className="min-w-0 flex-1 font-medium text-xs">
          {t('trustedFolders.pickerFoldersLabel')}
        </p>
        {onAdd ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px] text-muted-foreground"
            onClick={onAdd}
          >
            <FolderPlus className="mr-1 h-3.5 w-3.5" aria-hidden />
            {t('trustedFolders.add')}
          </Button>
        ) : null}
      </div>
      <ScrollArea className="min-h-0 flex-1 bg-background">
        {folders.map((folder) => {
          const selected = folder.id === selectedId
          return (
            <div key={folder.id} className={cn(selected && 'bg-primary/10')}>
              <SavedListRow
                accentClassName={selected ? 'bg-primary' : undefined}
                badge={<Folder className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />}
                primary={
                  <FavouritePrimaryLabel
                    name={folder.alias}
                    detail={<span className="font-mono">{folder.path}</span>}
                    signatureLabel={t('trustedFolders.path')}
                  />
                }
                primaryTitle={folder.alias}
                onOpen={() => onSelect(folder.id)}
              />
            </div>
          )
        })}
      </ScrollArea>
    </nav>
  )
}
