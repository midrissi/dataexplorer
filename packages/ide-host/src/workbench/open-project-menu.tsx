import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import { Clock, FolderOpen, FolderX, X } from 'lucide-react'
import { useRecentProjects } from '../hooks/use-recent-projects'
import { useIdeTranslation } from '../i18n/provider'
import { removeRecentProject } from '../lib/ide-storage'

interface OpenProjectMenuProps {
  onBrowse: () => void
  onOpenPath: (path: string) => void
  onCloseProject?: () => void
  variant?: 'header' | 'welcome'
}

export function OpenProjectMenu({
  onBrowse,
  onOpenPath,
  onCloseProject,
  variant = 'header',
}: OpenProjectMenuProps) {
  const { t } = useIdeTranslation()
  const recents = useRecentProjects()

  if (variant === 'welcome') {
    return (
      <div className="w-full space-y-3">
        <Button type="button" onClick={onBrowse} className="h-11 w-full shadow-sm">
          <FolderOpen className="mr-2 size-4" aria-hidden />
          {t('app.openProject')}
        </Button>
        {recents.length > 0 ? (
          <div className="border-border/80 bg-card/70 overflow-hidden rounded-xl border shadow-xs backdrop-blur-sm">
            <p className="border-border/60 text-muted-foreground flex items-center gap-1.5 border-b px-3 py-2 text-xs font-medium tracking-wide uppercase">
              <Clock className="size-3" aria-hidden />
              {t('app.recentProjects')}
            </p>
            <ul className="max-h-56 space-y-0.5 overflow-y-auto p-1.5">
              {recents.map((entry) => (
                <RecentProjectRow
                  key={entry.projectFilePath}
                  entry={entry}
                  onOpen={() => onOpenPath(entry.projectFilePath)}
                />
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-muted-foreground px-1 text-center text-xs leading-relaxed">
            {t('welcome.noRecents')}
          </p>
        )}
      </div>
    )
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex size-6 shrink-0 items-center justify-center rounded-md transition-colors"
          aria-label={t('app.openProject')}
        >
          <FolderOpen className="size-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-80">
        <DropdownMenuItem onClick={onBrowse}>
          <FolderOpen className="mr-2 size-4" />
          {t('app.openProject')}
        </DropdownMenuItem>
        {onCloseProject ? (
          <DropdownMenuItem onClick={onCloseProject}>
            <FolderX className="mr-2 size-4" />
            {t('app.closeProject')}
          </DropdownMenuItem>
        ) : null}
        {recents.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>{t('app.recentProjects')}</DropdownMenuLabel>
            {recents.map((entry) => (
              <DropdownMenuItem
                key={entry.projectFilePath}
                className="group flex items-start gap-2 py-2"
                onClick={() => onOpenPath(entry.projectFilePath)}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{entry.name}</p>
                  <p className="text-muted-foreground truncate text-[11px]">
                    {entry.projectFilePath}
                  </p>
                </div>
                <button
                  type="button"
                  className="hover:bg-muted shrink-0 rounded p-0.5 opacity-0 group-hover:opacity-100"
                  aria-label={t('app.removeRecentProject')}
                  onClick={(event) => {
                    event.stopPropagation()
                    removeRecentProject(entry.projectFilePath)
                  }}
                >
                  <X className="size-3" />
                </button>
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function RecentProjectRow({
  entry,
  onOpen,
}: {
  entry: { projectFilePath: string; name: string; openedAt: number }
  onOpen: () => void
}) {
  const { t } = useIdeTranslation()

  return (
    <li>
      <div className="group hover:bg-muted/70 flex items-center gap-1 rounded-lg transition-colors">
        <button
          type="button"
          className="focus-visible:ring-ring focus-visible:ring-offset-background min-w-0 flex-1 px-2.5 py-2 text-left focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none"
          onClick={onOpen}
        >
          <span className="block truncate text-sm font-medium">{entry.name}</span>
          <span className="text-muted-foreground mt-0.5 block truncate text-[11px]">
            {entry.projectFilePath}
          </span>
        </button>
        <button
          type="button"
          className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring mr-1 shrink-0 rounded-md p-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:outline-none"
          aria-label={t('app.removeRecentProject')}
          onClick={() => removeRecentProject(entry.projectFilePath)}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
    </li>
  )
}
