import type { ConfigurationTarget, SettingsSectionProps } from '@4d/ide-extension-api'
import { Button, cn } from '@4d/ui'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { resolveContributionLabel } from '../services/extension-i18n'
import { ResizableHandle } from './resizable-handle'
import { SettingsScopeProvider, useSettingsScope } from './settings-scope'
import type { WorkbenchSettingsViewState } from './settings-view-state'
import { useWorkbenchStore } from './workbench-store'

function SettingsScopeToolbar() {
  const { t } = useIdeTranslation()
  const { scope, setScope } = useSettingsScope()
  const project = useWorkbenchStore((s) => s.project)
  const executeCommand = useWorkbenchStore((s) => s.executeCommand)

  return (
    <div className="flex flex-wrap items-center gap-2 border-border/60 border-b bg-muted/15 px-3 py-2">
      <div className="inline-flex rounded-md border bg-background p-0.5">
        <button
          type="button"
          className={cn(
            'rounded-sm px-2.5 py-1 font-medium text-[11px] transition-colors',
            scope === 'user'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
          onClick={() => setScope('user')}
        >
          {t('settings.scope.user')}
        </button>
        <button
          type="button"
          disabled={!project}
          className={cn(
            'rounded-sm px-2.5 py-1 font-medium text-[11px] transition-colors',
            scope === 'project'
              ? 'bg-muted text-foreground'
              : 'text-muted-foreground hover:text-foreground',
            !project && 'cursor-not-allowed opacity-50'
          )}
          onClick={() => setScope('project')}
        >
          {t('settings.scope.project')}
        </button>
      </div>
      <p className="min-w-0 flex-1 text-[10px] text-muted-foreground">
        {scope === 'project' ? t('settings.scope.projectHint') : t('settings.scope.userHint')}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 text-[11px]"
        disabled={scope === 'project' && !project}
        onClick={() => {
          void executeCommand(
            scope === 'project'
              ? '4d.preferences.openProjectSettingsJson'
              : '4d.preferences.openUserSettingsJson'
          )
        }}
      >
        {t('settings.openJson')}
      </Button>
    </div>
  )
}

function SettingsPanelBody({
  initialScrollTop,
  onViewStateChange,
}: {
  initialScrollTop?: number
  onViewStateChange?: (state: unknown) => void
}) {
  const { t } = useIdeTranslation()
  const { scope } = useSettingsScope()
  const manifests = useWorkbenchStore((s) => s.manifests)
  const activeSettingsSection = useWorkbenchStore((s) => s.activeSettingsSection)
  const setActiveSettingsSection = useWorkbenchStore((s) => s.setActiveSettingsSection)
  const settingsSections = useWorkbenchStore((s) => s.settingsSections)
  const settingsNavWidth = useWorkbenchStore((s) => s.settingsNavWidth)
  const adjustSettingsNavWidth = useWorkbenchStore((s) => s.adjustSettingsNavWidth)
  const resetSettingsNavWidth = useWorkbenchStore((s) => s.resetSettingsNavWidth)

  const contentRef = useRef<HTMLDivElement>(null)
  const scopeRef = useRef(scope)
  scopeRef.current = scope
  const sectionRef = useRef(activeSettingsSection)
  sectionRef.current = activeSettingsSection
  const appliedScrollRef = useRef(false)
  const onViewStateChangeRef = useRef(onViewStateChange)
  onViewStateChangeRef.current = onViewStateChange

  const persistViewState = useCallback((patch: Partial<WorkbenchSettingsViewState> = {}) => {
    onViewStateChangeRef.current?.({
      scope: scopeRef.current,
      sectionId: sectionRef.current,
      scrollTop: contentRef.current?.scrollTop,
      ...patch,
    } satisfies WorkbenchSettingsViewState)
  }, [])

  // Persist scope / section into the editor session whenever they change (and once on mount).
  useEffect(() => {
    persistViewState({ scope, sectionId: activeSettingsSection })
  }, [scope, activeSettingsSection, persistViewState])

  useEffect(() => {
    if (appliedScrollRef.current || initialScrollTop === undefined) return
    const el = contentRef.current
    if (!el) return
    appliedScrollRef.current = true
    el.scrollTop = initialScrollTop
  }, [initialScrollTop])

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

  const selectSection = (id: string) => {
    setActiveSettingsSection(id)
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <SettingsScopeToolbar />
      <div className="flex min-h-0 min-w-0 flex-1">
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
                  onClick={() => selectSection(section.id)}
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
        <div
          ref={contentRef}
          className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6"
          onScroll={() => persistViewState()}
        >
          {active && ActiveComponent ? (
            <ActiveComponent extensionId={active.extensionId} />
          ) : (
            <p className="text-muted-foreground text-sm">{t('settings.selectSection')}</p>
          )}
        </div>
      </div>
    </div>
  )
}

export function SettingsPanel({
  initialScope = 'user',
  initialScrollTop,
  onViewStateChange,
}: {
  initialScope?: ConfigurationTarget
  initialScrollTop?: number
  onViewStateChange?: (state: unknown) => void
} = {}) {
  return (
    <SettingsScopeProvider initialScope={initialScope}>
      <SettingsPanelBody
        initialScrollTop={initialScrollTop}
        onViewStateChange={onViewStateChange}
      />
    </SettingsScopeProvider>
  )
}

export type { SettingsSectionProps }
