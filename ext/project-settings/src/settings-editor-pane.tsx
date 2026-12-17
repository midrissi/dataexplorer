import type { EditorPaneProps } from '@4d/ide-extension-api'
import { useSyncedEditorViewState } from '@4d/ide-host'
import { parseSettingsXml, type SettingsDocument, serializeSettingsXml } from '@4d/ide-project'
import { cn, Label, Switch } from '@4d/ui'
import { useEffect, useRef, useState } from 'react'

type SettingsSectionId = 'rest' | 'cors' | 'publish'

interface ProjectSettingsViewState {
  activeSection?: SettingsSectionId
  scrollTop?: number
}

const SECTIONS: { id: SettingsSectionId; label: string }[] = [
  { id: 'rest', label: 'REST' },
  { id: 'cors', label: 'Web / CORS' },
  { id: 'publish', label: 'Publishing' },
]

export function SettingsEditorPane({
  document,
  onChange,
  onSave,
  viewState,
  onViewStateChange,
  history,
}: EditorPaneProps) {
  const saved = viewState as ProjectSettingsViewState | undefined
  const [settings, setSettings] = useState<SettingsDocument>(() =>
    parseSettingsXml(document.content)
  )
  const [activeSection, setActiveSection] = useState<SettingsSectionId>(
    () => saved?.activeSection ?? 'rest'
  )
  const contentRef = useRef<HTMLDivElement>(null)
  const activeSectionRef = useRef(activeSection)
  activeSectionRef.current = activeSection

  useSyncedEditorViewState<ProjectSettingsViewState>(history, viewState, (state) => {
    if (state?.activeSection) setActiveSection(state.activeSection)
    if (contentRef.current && state?.scrollTop !== undefined) {
      contentRef.current.scrollTop = state.scrollTop
    }
  })

  useEffect(() => {
    setSettings(parseSettingsXml(document.content))
  }, [document.content])

  useEffect(() => {
    if (contentRef.current && saved?.scrollTop !== undefined) {
      contentRef.current.scrollTop = saved.scrollTop
    }
  }, [saved?.scrollTop])

  const persistViewState = (patch: Partial<ProjectSettingsViewState>) => {
    onViewStateChange?.({
      activeSection: activeSectionRef.current,
      scrollTop: contentRef.current?.scrollTop,
      ...patch,
    })
  }

  const selectSection = (id: SettingsSectionId) => {
    setActiveSection(id)
    persistViewState({ activeSection: id })
  }

  const update = (patch: Partial<SettingsDocument>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    persistViewState({})
    onChange(serializeSettingsXml(next))
  }

  return (
    <div className="flex h-full">
      <aside className="border-border w-48 shrink-0 overflow-auto border-r p-2">
        <div className="text-muted-foreground mb-2 text-xs font-medium uppercase">Sections</div>
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            className={cn(
              'hover:bg-muted block w-full rounded px-2 py-1 text-left text-sm',
              section.id === activeSection && 'bg-muted font-medium'
            )}
            onClick={() => selectSection(section.id)}
          >
            {section.label}
          </button>
        ))}
      </aside>
      <div
        ref={contentRef}
        className="min-w-0 flex-1 overflow-auto p-6"
        onScroll={() => persistViewState({})}
      >
        <h2 className="mb-4 text-lg font-semibold">Project Settings</h2>
        <div className="max-w-lg space-y-4">
          {activeSection === 'rest' ? (
            <SettingRow
              label="REST launch at startup"
              checked={settings.restEnabled}
              onCheckedChange={(checked) => update({ restEnabled: checked })}
            />
          ) : null}
          {activeSection === 'cors' ? (
            <SettingRow
              label="CORS enabled"
              checked={settings.corsEnabled}
              onCheckedChange={(checked) => update({ corsEnabled: checked })}
            />
          ) : null}
          {activeSection === 'publish' ? (
            <SettingRow
              label="Publish at startup"
              checked={settings.publishAtStartup}
              onCheckedChange={(checked) => update({ publishAtStartup: checked })}
            />
          ) : null}
        </div>
        <button
          type="button"
          className="bg-primary text-primary-foreground mt-6 rounded-md px-3 py-1.5 text-sm"
          onClick={() => void onSave()}
        >
          Save settings
        </button>
      </div>
    </div>
  )
}

function SettingRow({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="border-border flex items-center justify-between gap-4 rounded-md border p-3">
      <Label htmlFor={label}>{label}</Label>
      <Switch id={label} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}
