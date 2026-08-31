import type { ExtensionContext } from '@4d/ide-extension-api'
import { createUri } from '@4d/ide-extension-api'
import {
  AppearanceSettings,
  ConfigurationForm,
  EXTENSIONS_EDITOR_ID,
  EXTENSIONS_TAB_PATH,
  OutputVerbositySettings,
  openProjectSettingsJson,
  openUserSettingsJson,
  SETTINGS_EDITOR_ID,
  SETTINGS_TAB_PATH,
  TerminalSettings,
  useWorkbenchStore,
} from '@4d/ide-host'

export { contributes } from './manifest'

async function openSettingsTab(ctx: ExtensionContext, sectionId?: string): Promise<void> {
  const store = useWorkbenchStore.getState()
  if (sectionId) {
    store.setActiveSettingsSection(sectionId)
  } else if (!store.activeSettingsSection) {
    const sections = store.manifests.flatMap((manifest) => manifest.contributes.settings ?? [])
    store.setActiveSettingsSection(sections[0]?.id ?? null)
  }

  await ctx.window.reopenEditor(createUri(SETTINGS_TAB_PATH), {
    editorId: SETTINGS_EDITOR_ID,
    languageId: 'plaintext',
    content: '',
    preview: false,
    label: ctx.i18n.t('views.settings'),
  })
}

async function openExtensionsTab(ctx: ExtensionContext): Promise<void> {
  await ctx.window.reopenEditor(createUri(EXTENSIONS_TAB_PATH), {
    editorId: EXTENSIONS_EDITOR_ID,
    languageId: 'plaintext',
    content: '',
    preview: false,
    label: ctx.i18n.t('views.extensions'),
  })
}

export async function activate(ctx: ExtensionContext): Promise<void> {
  ctx.settings.registerSection('4d.preferences.general', ({ extensionId }) => (
    <div className="space-y-6">
      <AppearanceSettings />
      <TerminalSettings />
      <ConfigurationForm
        extensionId={extensionId}
        title="settings.section.4d.preferences.general"
      />
    </div>
  ))

  ctx.settings.registerSection('4d.preferences.output', () => <OutputVerbositySettings />)

  ctx.commands.registerCommand('4d.preferences.open', (section?: unknown) => {
    void openSettingsTab(ctx, typeof section === 'string' ? section : undefined)
  })

  ctx.commands.registerCommand('4d.preferences.openUserSettingsJson', () => {
    void openUserSettingsJson(ctx)
  })

  ctx.commands.registerCommand('4d.preferences.openProjectSettingsJson', () => {
    void openProjectSettingsJson(ctx)
  })

  ctx.commands.registerCommand('4d.extensions.open', () => {
    void openExtensionsTab(ctx)
  })
}

export function deactivate(): void {}
