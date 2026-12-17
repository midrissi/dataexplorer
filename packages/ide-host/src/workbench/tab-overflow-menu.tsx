import type { Uri } from '@4d/ide-extension-api'
import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@4d/ui'
import { Check, ChevronDown } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { friendlyEditorTabLabel } from '../lib/friendly-editor-tab-label'
import { ExplorerFileIcon } from './explorer-file-icon'
import type { EditorTab } from './workbench-store'

export function TabOverflowMenu({
  tabs,
  activeTabUri,
  getRelativePath,
  isDirty,
  isDeleted,
  onSelect,
}: {
  tabs: EditorTab[]
  activeTabUri: string | null
  getRelativePath: (tab: EditorTab) => string
  isDirty: (tab: EditorTab) => boolean
  isDeleted: (tab: EditorTab) => boolean
  onSelect: (uri: Uri) => void
}) {
  const { t } = useIdeTranslation()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'border-border/60 flex h-8 w-8 shrink-0 items-center justify-center border-l',
            'text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors',
            'focus-visible:ring-ring focus-visible:ring-1 focus-visible:outline-none focus-visible:ring-inset'
          )}
          aria-label={t('workbench.openTabsMenu')}
          title={t('workbench.openTabsMenu')}
        >
          <ChevronDown className="size-3.5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 max-w-80 min-w-52 overflow-y-auto">
        {tabs.map((tab) => {
          const relativePath = getRelativePath(tab)
          const active = tab.uri.path === activeTabUri
          const dirty = isDirty(tab)
          const deleted = isDeleted(tab)
          return (
            <DropdownMenuItem
              key={tab.uri.path}
              className="flex items-center gap-2"
              onSelect={() => onSelect(tab.uri)}
            >
              {active ? (
                <Check className="text-primary size-3.5 shrink-0" aria-hidden />
              ) : (
                <span className="size-3.5 shrink-0" aria-hidden />
              )}
              <ExplorerFileIcon
                relativePath={relativePath}
                kind="file"
                className={cn('size-3.5 shrink-0', deleted && 'opacity-60')}
              />
              <span
                className={cn(
                  'min-w-0 flex-1 truncate',
                  active && 'text-foreground',
                  active && !tab.isPreview && 'font-medium',
                  tab.isPreview && 'italic',
                  deleted && 'text-destructive/90 line-through'
                )}
                title={relativePath}
              >
                {friendlyEditorTabLabel(tab)}
              </span>
              {dirty ? (
                <span
                  className="bg-primary size-1.5 shrink-0 rounded-full"
                  title={deleted ? t('editor.deletedTitle') : t('workbench.modified')}
                  aria-hidden
                />
              ) : null}
              {tab.isPinned ? (
                <span className="text-muted-foreground shrink-0 text-[10px]">
                  {t('workbench.pinned')}
                </span>
              ) : null}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
