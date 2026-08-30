import { Blocks, Bug, FolderTree, GitBranch, Settings, Sparkles } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'
import { resolveContributionLabel } from '../services/extension-i18n'
import { ActivityBarItem } from './activity-bar-item'
import { resolveManifestIcon } from './extension-manager-icons'
import { EXTENSIONS_TAB_PATH } from './extensions-tab'
import { SETTINGS_TAB_PATH } from './settings-tab'
import { useWorkbenchStore } from './workbench-store'

const VIEW_ICONS: Record<string, typeof FolderTree> = {
  '4d.explorer': FolderTree,
  '4d.git': GitBranch,
  '4d.ai': Sparkles,
  '4d.debug': Bug,
  '4d.preferences': Settings,
  '4d.extensions': Blocks,
}

const SIDEBAR_TITLE_HOST_KEYS: Record<string, string> = {
  '4d.explorer': 'workbench.explorer',
  '4d.ai': 'workbench.ai',
  '4d.preferences': 'settings.navTitle',
  '4d.extensions': 'extensions.title',
}

export function ActivityBar() {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const activeSidebarView = useWorkbenchStore((s) => s.activeSidebarView)
  const setActiveSidebarView = useWorkbenchStore((s) => s.setActiveSidebarView)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const viewBadges = useWorkbenchStore((s) => s.viewBadges)

  const views = manifests.flatMap((m) =>
    (m.contributes.views?.sidebar ?? []).map((view) => ({
      ...view,
      extensionId: m.id,
    }))
  )

  return (
    <nav
      className="flex w-12 shrink-0 flex-col items-center gap-1.5 border-border border-r bg-sidebar py-2.5"
      aria-label={t('workbench.explorer')}
    >
      {views.map((view) => {
        const Icon = VIEW_ICONS[view.id] ?? resolveManifestIcon(view.icon)
        const title = resolveContributionLabel(
          view.extensionId,
          view.title,
          SIDEBAR_TITLE_HOST_KEYS[view.id]
        )
        const active =
          view.id === '4d.preferences'
            ? activeTabUri === SETTINGS_TAB_PATH
            : view.id === '4d.extensions'
              ? activeTabUri === EXTENSIONS_TAB_PATH
              : activeSidebarView === view.id
        return (
          <ActivityBarItem
            key={view.id}
            title={title}
            active={active}
            Icon={Icon}
            badge={viewBadges.get(view.id)}
            onSelect={() => setActiveSidebarView(view.id)}
          />
        )
      })}
      {views.length === 0 ? (
        <span className="px-1 text-[10px] text-muted-foreground">{t('workbench.explorer')}</span>
      ) : null}
    </nav>
  )
}
