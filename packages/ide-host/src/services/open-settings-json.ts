import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import {
  VIRTUAL_PROJECT_SETTINGS_PATH,
  VIRTUAL_USER_SETTINGS_PATH,
} from '../services/configuration-builtins'
import { configurationStore } from '../services/configuration-store'

/** Force the text editor so settings.json is not claimed by the Settings UI. */
export function settingsJsonEditorOptions(label: string): {
  languageId: 'json'
  preview: false
  editorId: 'workbench.text'
  label: string
} {
  return {
    languageId: 'json',
    preview: false,
    editorId: 'workbench.text',
    label,
  }
}

export async function openUserSettingsJson(ctx: ExtensionContext): Promise<void> {
  const persistence = configurationStore.getPersistence()
  const filePath = persistence ? await persistence.ensureUserFile() : null
  if (filePath) {
    await ctx.window.openEditor(createUri(filePath), settingsJsonEditorOptions('settings.json'))
    return
  }
  await ctx.window.openEditor(
    createUri(VIRTUAL_USER_SETTINGS_PATH),
    settingsJsonEditorOptions('settings.json (User)')
  )
}

export async function openProjectSettingsJson(ctx: ExtensionContext): Promise<void> {
  const root = configurationStore.getProjectRoot()
  if (!root) {
    throw new Error('No project open')
  }
  const persistence = configurationStore.getPersistence()
  const filePath = persistence ? await persistence.ensureProjectFile(root) : null
  if (filePath) {
    await ctx.window.openEditor(createUri(filePath), settingsJsonEditorOptions('settings.json'))
    return
  }
  await ctx.window.openEditor(
    createUri(VIRTUAL_PROJECT_SETTINGS_PATH),
    settingsJsonEditorOptions('settings.json (Project)')
  )
}
