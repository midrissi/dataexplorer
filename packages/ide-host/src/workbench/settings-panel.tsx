import type { SettingsSectionProps } from '@4d/ide-extension-api'
import { cn } from '@4d/ui'
import { useMemo } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { resolveContributionLabel } from '../services/extension-i18n'
import { ResizableHandle } from './resizable-handle'
import { useWorkbenchStore } from './workbench-store'

export function SettingsPanel() {
  const { t } = useIdeTranslation()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const activeSettingsSection = useWorkbenchStore((s) => s.activeSettingsSection)
  const setActiveSettingsSection = useWorkbenchStore((s) => s.setActiveSettingsSection)
  const settingsSections = useWorkbenchStore((s) => s.settingsSections)
  const settingsNavWidth = useWorkbenchStore((s) => s.settingsNavWidth)
  const adjustSettingsNavWidth = useWorkbenchStore((s) => s.adjustSettingsNavWidth)
  const resetSettingsNavWidth = useWorkbenchStore((s) => s.resetSettingsNavWidth)

  const sections = useMemo(
    () =>
      manifests
        .flatMap((manifest) =>
          (manifest.contributes.settings ?? []).map((section) => ({
            ...section,
            extensionId: manifest.id,
            displayName: manifest.displayName,
          }))
        )
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [manifests]
  )

  const active =
    sections.find((section) => section.id === activeSettingsSection) ?? sections[0] ?? null
  const ActiveComponent = active ? settingsSections.get(active.id) : null

  return (
    <div className="flex min-w-0 flex-1">
      <nav
        className="flex shrink-0 flex-col border-border/70 border-r bg-muted/10"
        style={{ width: settingsNavWidth }}
      >
        <div className="flex items-center gap-2 border-border/60 border-b bg-muted/25 px-2 py-1.5">
          <p className="min-w-0 flex-1 font-medium text-xs">{t('settings.navTitle')}</p>
          {sections.length > 0 ? (
            <span className="rounded-full border bg-background/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">
              {sections.length}
            </span>
          ) : null}
        </div>
        <div className="flex-1 overflow-y-auto bg-background/40 p-1">
          {sections.map((section) => {
            const title = resolveContributionLabel(
              section.extensionId,
              section.title,
              `settings.section.${section.id}`
            )
            const description = section.description
              ? resolveContributionLabel(
                  section.extensionId,
                  section.description,
                  `settings.section.${section.id}.description`
                )
              : resolveContributionLabel(
                  section.extensionId,
                  section.displayName,
                  `settings.section.${section.id}.description`
                )
            return (
              <button
                key={section.id}
                type="button"
                className={cn(
                  'mb-0.5 flex w-full flex-col rounded-sm px-2 py-1.5 text-left transition-colors',
                  active?.id === section.id
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                )}
                onClick={() => setActiveSettingsSection(section.id)}
              >
                <span className="font-medium text-[11px]">{title}</span>
                <span className="text-[10px] leading-snug opacity-80">{description}</span>
              </button>
            )
          })}
        </div>
      </nav>
      <ResizableHandle
        axis="horizontal"
        onResize={adjustSettingsNavWidth}
        onDoubleClick={resetSettingsNavWidth}
        ariaLabel="Resize settings sidebar"
      />
      <div className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
        {active && ActiveComponent ? (
          <ActiveComponent extensionId={active.extensionId} />
        ) : (
          <p className="text-muted-foreground text-sm">{t('settings.selectSection')}</p>
        )}
      </div>
    </div>
  )
}

export type { SettingsSectionProps }
