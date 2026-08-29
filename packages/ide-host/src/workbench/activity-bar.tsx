import { Blocks, Bug, FolderTree, GitBranch, Settings, Sparkles } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { resolveManifestIcon } from './extension-manager-icons'
import { useWorkbenchStore } from './workbench-store'

const VIEW_ICONS: Record<string, typeof FolderTree> = {
  '4d.explorer': FolderTree,
  '4d.git': GitBranch,
  '4d.ai': Sparkles,
  '4d.debug': Bug,
  '4d.preferences': Settings,
  '4d.extensions': Blocks,
}

export function ActivityBar() {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const activeSidebarView = useWorkbenchStore((s) => s.activeSidebarView)
  const setActiveSidebarView = useWorkbenchStore((s) => s.setActiveSidebarView)

  const views = manifests.flatMap((m) => m.contributes.views?.sidebar ?? [])

  return (
    <nav className="flex w-12 shrink-0 flex-col items-center gap-1 border-border border-r bg-sidebar py-2">
      {views.map((view) => {
        const Icon = VIEW_ICONS[view.id] ?? resolveManifestIcon(view.icon)
        const active = activeSidebarView === view.id
        return (
          <button
            key={view.id}
            type="button"
            title={view.title}
            aria-label={view.title}
            className={`flex size-10 items-center justify-center rounded-md ${
              active
                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                : 'text-muted-foreground hover:bg-muted'
            }`}
            onClick={() => setActiveSidebarView(view.id)}
          >
            <Icon className="size-5" />
          </button>
        )
      })}
      {views.length === 0 ? (
        <span className="px-1 text-[10px] text-muted-foreground">{t('workbench.explorer')}</span>
      ) : null}
    </nav>
  )
}
