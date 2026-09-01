import { beforeEach, describe, expect, it } from 'bun:test'
import type { ExtensionManifest } from '@4d/ide-extension-api'
import { configurationStore } from './configuration-store'
import {
  resolveInstallRequirements,
  resolveSetupInitialValues,
} from './extension-install-requirements'

const clinePkg: ExtensionManifest = {
  id: 'user.cline',
  displayName: 'Cline',
  description: '',
  version: '0.1.0',
  publisher: 'Local',
  environments: ['desktop'],
  contributes: {
    configuration: {
      properties: {
        provider: {
          type: 'string',
          default: 'anthropic',
          enum: ['anthropic', 'openai-native', 'openrouter'],
          setup: true,
        },
        model: { type: 'string', default: 'claude-sonnet-4-6', setup: true },
        apiKey: { type: 'string', default: '', setup: true, secret: true },
      },
    },
    executables: [{ id: 'user.cline.sidecar', path: 'dist/sidecar', title: 'Sidecar' }],
  },
}

describe('resolveSetupInitialValues', () => {
  beforeEach(async () => {
    await configurationStore.replaceLayer('user', {})
    await configurationStore.setProjectRoot('/tmp/test-project')
    await configurationStore.replaceLayer('project', {})
  })

  it('prefills flat user settings overrides', async () => {
    await configurationStore.update('user.cline.provider', 'openai-native', 'user')
    await configurationStore.update('user.cline.model', 'gpt-5', 'user')
    await configurationStore.update('user.cline.apiKey', 'sk-test', 'user')

    const { requirements } = resolveInstallRequirements(clinePkg, [])
    const values = resolveSetupInitialValues('user.cline', requirements, clinePkg)

    expect(values.provider).toBe('openai-native')
    expect(values.model).toBe('gpt-5')
    expect(values.apiKey).toBe('sk-test')
  })

  it('prefills nested user settings block', async () => {
    await configurationStore.replaceLayer('user', {
      'user.cline': {
        provider: 'openrouter',
        model: 'anthropic/claude-sonnet-4',
        apiKey: 'nested-key',
      },
    })

    const { requirements } = resolveInstallRequirements(clinePkg, [])
    const values = resolveSetupInitialValues('user.cline', requirements, clinePkg)

    expect(values.provider).toBe('openrouter')
    expect(values.model).toBe('anthropic/claude-sonnet-4')
    expect(values.apiKey).toBe('nested-key')
  })

  it('prefers project overrides over user values', async () => {
    await configurationStore.update('user.cline.provider', 'anthropic', 'user')
    await configurationStore.update('user.cline.model', 'claude-sonnet-4-6', 'user')
    await configurationStore.update('user.cline.provider', 'openai-native', 'project')
    await configurationStore.update('user.cline.model', 'gpt-5', 'project')

    const { requirements } = resolveInstallRequirements(clinePkg, [])
    const values = resolveSetupInitialValues('user.cline', requirements, clinePkg)

    expect(values.provider).toBe('openai-native')
    expect(values.model).toBe('gpt-5')
  })
})
