import type { EditorPaneProps } from '@4d/ide-extension-api'
import { parseSettingsXml, serializeSettingsXml, type SettingsDocument } from '@4d/ide-project'
import { Label, Switch } from '@4d/ui'
import { useEffect, useState } from 'react'

export function SettingsEditorPane({ document, onChange, onSave }: EditorPaneProps) {
  const [settings, setSettings] = useState<SettingsDocument>(() => parseSettingsXml(document.content))

  useEffect(() => {
    setSettings(parseSettingsXml(document.content))
  }, [document.content])

  const update = (patch: Partial<SettingsDocument>) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    onChange(serializeSettingsXml(next))
  }

  return (
    <div className="h-full overflow-auto p-6">
      <h2 className="mb-4 text-lg font-semibold">Project Settings</h2>
      <div className="max-w-lg space-y-4">
        <SettingRow
          label="REST launch at startup"
          checked={settings.restEnabled}
          onCheckedChange={(checked) => update({ restEnabled: checked })}
        />
        <SettingRow
          label="CORS enabled"
          checked={settings.corsEnabled}
          onCheckedChange={(checked) => update({ corsEnabled: checked })}
        />
        <SettingRow
          label="Publish at startup"
          checked={settings.publishAtStartup}
          onCheckedChange={(checked) => update({ publishAtStartup: checked })}
        />
      </div>
      <button
        type="button"
        className="mt-6 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
        onClick={() => void onSave()}
      >
        Save settings
      </button>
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
    <div className="flex items-center justify-between gap-4 rounded-md border border-border p-3">
      <Label htmlFor={label}>{label}</Label>
      <Switch id={label} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}
