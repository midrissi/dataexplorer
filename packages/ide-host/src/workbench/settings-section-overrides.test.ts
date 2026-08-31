import { beforeEach, describe, expect, it } from 'bun:test'
import type { ExtensionManifest } from '@4d/ide-extension-api'
import { configurationStore } from '../services/configuration-store'
import {
  configKeysForSettingsSection,
  resetSettingsSectionOverrides,
  settingsSectionHasOverride,
} from './settings-section-overrides'

const emptyManifest = (id: string, withVerbosity = false): ExtensionManifest => ({
  id,
  displayName: id,
  description: '',
  version: '0.0.0',
  publisher: 'test',
  environments: ['browser'],
  contributes: {
    configuration: withVerbosity
      ? {
          properties: {
            outputVerbosity: {
              type: 'string',
              default: 'info',
            },
          },
        }
      : undefined,
  },
})

describe('configKeysForSettingsSection', () => {
  beforeEach(() => {
    configurationStore.registerBuiltinDefaults({
      'workbench.themeMode': { type: 'string', default: 'system' },
      'workbench.colorTheme': { type: 'string', default: 'slate' },
      'workbench.locale': { type: 'string', default: 'en' },
      'terminal.integrated.shell': { type: 'string', default: '' },
    })
    configurationStore.registerManifest({
      ...emptyManifest('4d.preferences'),
      contributes: {
        configuration: {
          properties: {
            enablePreview: { type: 'boolean', default: true },
          },
        },
      },
    })
    configurationStore.registerManifest({
      ...emptyManifest('4d.git'),
      contributes: {
        configuration: {
          properties: {
            autofetchSeconds: { type: 'number', default: 180 },
          },
        },
      },
    })
    configurationStore.registerManifest({
      ...emptyManifest('4d.lsp', true),
      contributes: {
        configuration: {
          properties: {
            tool4dPath: { type: 'string', default: '' },
            autoStartLsp: { type: 'boolean', default: true },
            outputVerbosity: { type: 'string', default: 'info' },
          },
        },
      },
    })
  })

  it('maps general preferences to builtins + preference keys', () => {
    const keys = configKeysForSettingsSection('4d.preferences.general', '4d.preferences', [])
    expect(keys).toContain('workbench.themeMode')
    expect(keys).toContain('terminal.integrated.shell')
    expect(keys).toContain('4d.preferences.enablePreview')
  })

  it('maps output section to verbosity keys across manifests', () => {
    const keys = configKeysForSettingsSection('4d.preferences.output', '4d.preferences', [
      emptyManifest('4d.git', true),
      emptyManifest('4d.explorer'),
    ])
    expect(keys).toEqual(['4d.git.outputVerbosity'])
  })

  it('maps tool4d section to path/autoStart only', () => {
    const keys = configKeysForSettingsSection('4d.lsp.tool4d', '4d.lsp', [])
    expect(keys).toContain('4d.lsp.tool4dPath')
    expect(keys).toContain('4d.lsp.autoStartLsp')
    expect(keys).not.toContain('4d.lsp.outputVerbosity')
  })

  it('maps extension sections to extension-prefixed keys', () => {
    const keys = configKeysForSettingsSection('4d.git', '4d.git', [])
    expect(keys).toEqual(['4d.git.autofetchSeconds'])
  })
})

describe('settingsSectionHasOverride', () => {
  it('detects user-scope overrides', async () => {
    configurationStore.registerBuiltinDefaults({
      'workbench.themeMode': { type: 'string', default: 'system' },
    })
    await configurationStore.update('workbench.themeMode', undefined, 'user')
    expect(settingsSectionHasOverride(['workbench.themeMode'], 'user')).toBe(false)
    await configurationStore.update('workbench.themeMode', 'dark', 'user')
    expect(settingsSectionHasOverride(['workbench.themeMode'], 'user')).toBe(true)
    await configurationStore.update('workbench.themeMode', undefined, 'user')
  })

  it('clears user-scope overrides for a section', async () => {
    configurationStore.registerBuiltinDefaults({
      'workbench.themeMode': { type: 'string', default: 'system' },
      'workbench.locale': { type: 'string', default: 'en' },
    })
    await configurationStore.update('workbench.themeMode', 'dark', 'user')
    await configurationStore.update('workbench.locale', 'fr', 'user')
    const cleared = await resetSettingsSectionOverrides(
      ['workbench.themeMode', 'workbench.locale'],
      'user'
    )
    expect(cleared).toBe(2)
    expect(settingsSectionHasOverride(['workbench.themeMode', 'workbench.locale'], 'user')).toBe(
      false
    )
  })
})
