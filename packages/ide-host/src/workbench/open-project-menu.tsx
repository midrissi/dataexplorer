import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import { Clock, FolderOpen, X } from 'lucide-react'
import { useRecentProjects } from '../hooks/use-recent-projects'
import { useIdeTranslation } from '../i18n/provider'
import { removeRecentProject } from '../lib/ide-storage'

interface OpenProjectMenuProps {
  onBrowse: () => void
  onOpenPath: (path: string) => void
  variant?: 'header' | 'welcome'
}

export function OpenProjectMenu({
  onBrowse,
  onOpenPath,
  variant = 'header',
}: OpenProjectMenuProps) {
  const { t } = useIdeTranslation()
  const recents = useRecentProjects()

  if (variant === 'welcome') {
    return (
      <div className="mt-4 w-full max-w-md space-y-3">
        <Button type="button" onClick={onBrowse} className="w-full">
          <FolderOpen className="mr-2 size-4" />
          {t('app.openProject')}
        </Button>
        {recents.length > 0 ? (
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="mb-2 flex items-center gap-1.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">
              <Clock className="size-3" />
              {t('app.recentProjects')}
            </p>
            <ul className="space-y-1">
              {recents.map((entry) => (
                <RecentProjectRow
                  key={entry.projectFilePath}
                  entry={entry}
                  onOpen={() => onOpenPath(entry.projectFilePath)}
                />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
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
                  <p className="truncate text-[11px] text-muted-foreground">
                    {entry.projectFilePath}
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded p-0.5 opacity-0 hover:bg-muted group-hover:opacity-100"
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
      <div className="group flex items-center gap-1 rounded-md hover:bg-muted/60">
        <button type="button" className="min-w-0 flex-1 px-2 py-1.5 text-left" onClick={onOpen}>
          <span className="block truncate font-medium text-sm">{entry.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {entry.projectFilePath}
          </span>
        </button>
        <button
          type="button"
          className="mr-1 shrink-0 rounded p-1 opacity-0 hover:bg-muted group-hover:opacity-100"
          aria-label={t('app.removeRecentProject')}
          onClick={() => removeRecentProject(entry.projectFilePath)}
        >
          <X className="size-3" />
        </button>
      </div>
    </li>
  )
}
