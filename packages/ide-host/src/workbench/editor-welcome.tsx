import { Button, cn } from '@4d/ui'
import { Blocks, Command, FileSearch, FolderTree, type LucideIcon, Settings2 } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { formatModShortcut } from '../lib/mod-key-label'
import { useWorkbenchStore } from './workbench-store'

type WelcomeAction = {
  id: string
  labelKey: string
  hintKey: string
  icon: LucideIcon
  shortcut?: string
  run: () => void
}

/**
 * Empty editor surface when a project is open but no tab is active.
 * Guides the user into common next steps without competing with chrome.
 */
export function EditorWelcome() {
  const { t } = useIdeTranslation()
  const project = useWorkbenchStore((s) => s.project)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)
  const setActiveSidebarView = useWorkbenchStore((s) => s.setActiveSidebarView)

  const actions: WelcomeAction[] = [
    {
      id: 'goToFile',
      labelKey: 'welcome.goToFile',
      hintKey: 'welcome.goToFileHint',
      icon: FileSearch,
      shortcut: formatModShortcut({ key: 'P' }),
      run: () => void executeCommand('workbench.goToFile'),
    },
    {
      id: 'commands',
      labelKey: 'welcome.showCommands',
      hintKey: 'welcome.showCommandsHint',
      icon: Command,
      shortcut: formatModShortcut({ key: 'P', shift: true }),
      run: () => void executeCommand('workbench.showCommandPalette'),
    },
    {
      id: 'explorer',
      labelKey: 'welcome.showExplorer',
      hintKey: 'welcome.showExplorerHint',
      icon: FolderTree,
      run: () => setActiveSidebarView('4d.explorer'),
    },
    {
      id: 'extensions',
      labelKey: 'welcome.showExtensions',
      hintKey: 'welcome.showExtensionsHint',
      icon: Blocks,
      run: () => void executeCommand('4d.extensions.open'),
    },
    {
      id: 'settings',
      labelKey: 'welcome.openSettings',
      hintKey: 'welcome.openSettingsHint',
      icon: Settings2,
      run: () => void executeCommand('4d.preferences.open'),
    },
  ]

  return (
    <div className="relative flex h-full min-h-0 items-center justify-center overflow-hidden px-6 py-10">
      <div
        className="bg-primary/10 pointer-events-none absolute -top-24 left-1/2 size-[28rem] -translate-x-1/2 rounded-full blur-3xl"
        aria-hidden
      />
      <div
        className="bg-muted-foreground/5 pointer-events-none absolute right-0 bottom-0 size-72 translate-x-1/4 translate-y-1/4 rounded-full blur-3xl"
        aria-hidden
      />

      <section className="fade-in-0 zoom-in-95 animate-in relative flex w-full max-w-md flex-col duration-300">
        <header className="mb-6 text-center">
          <div className="border-primary/20 bg-primary/5 text-primary mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border shadow-sm">
            <FolderTree className="size-6" aria-hidden />
          </div>
          <h1 className="text-foreground text-xl font-semibold tracking-tight">
            {project?.name ?? t('app.title')}
          </h1>
          <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
            {t('welcome.editorSubtitle')}
          </p>
        </header>

        <ul className="border-border/80 bg-card/70 space-y-1 rounded-xl border p-1.5 shadow-xs backdrop-blur-sm">
          {actions.map((action) => (
            <li key={action.id}>
              <WelcomeActionButton action={action} />
            </li>
          ))}
        </ul>

        <p className="text-muted-foreground mt-5 text-center text-xs leading-relaxed">
          {t('welcome.editorTip', { shortcut: formatModShortcut({ key: 'P' }) })}
        </p>
      </section>
    </div>
  )
}

function WelcomeActionButton({ action }: { action: WelcomeAction }) {
  const { t } = useIdeTranslation()
  const Icon = action.icon

  return (
    <Button
      type="button"
      variant="ghost"
      className={cn(
        'h-auto w-full justify-start gap-3 rounded-lg px-3 py-2.5 text-left font-normal',
        'hover:bg-muted/80'
      )}
      onClick={action.run}
    >
      <span className="border-border/70 bg-muted/50 text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md border">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-foreground block text-sm font-medium">{t(action.labelKey)}</span>
        <span className="text-muted-foreground mt-0.5 block truncate text-xs">
          {t(action.hintKey)}
        </span>
      </span>
      {action.shortcut ? (
        <kbd className="border-border bg-muted/70 text-muted-foreground shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
          {action.shortcut}
        </kbd>
      ) : null}
    </Button>
  )
}
