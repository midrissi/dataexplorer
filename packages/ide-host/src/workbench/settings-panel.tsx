import type { SettingsSectionProps } from '@4d/ide-extension-api'
import { cn } from '@4d/ui'
import { useMemo } from 'react'
import { ResizableHandle } from './resizable-handle'
import { useWorkbenchStore } from './workbench-store'

export function SettingsPanel() {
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
          })),
        )
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [manifests],
  )

  const active =
    sections.find((section) => section.id === activeSettingsSection) ?? sections[0] ?? null
  const ActiveComponent = active ? settingsSections.get(active.id) : null

  return (
    <div className="flex min-w-0 flex-1">
      <nav
        className="flex shrink-0 flex-col border-r border-border bg-sidebar/50"
        style={{ width: settingsNavWidth }}
      >
        <div className="border-b border-border px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Settings
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              className={cn(
                'mb-0.5 flex w-full flex-col rounded-md px-2 py-1.5 text-left text-sm transition-colors',
                active?.id === section.id
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
              onClick={() => setActiveSettingsSection(section.id)}
            >
              <span className="font-medium">{section.title}</span>
              {section.description ? (
                <span className="text-[11px] opacity-80">{section.description}</span>
              ) : (
                <span className="text-[11px] opacity-60">{section.displayName}</span>
              )}
            </button>
          ))}
        </div>
      </nav>
      <ResizableHandle
        axis="horizontal"
        onResize={adjustSettingsNavWidth}
        onDoubleClick={resetSettingsNavWidth}
        ariaLabel="Resize settings sidebar"
      />
      <div className="min-w-0 flex-1 overflow-y-auto p-6">
        {active && ActiveComponent ? (
          <ActiveComponent extensionId={active.extensionId} />
        ) : (
          <p className="text-sm text-muted-foreground">Select a settings section.</p>
        )}
      </div>
    </div>
  )
}

export type { SettingsSectionProps }
