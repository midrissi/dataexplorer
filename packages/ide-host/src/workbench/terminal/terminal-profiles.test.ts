import { describe, expect, test } from 'bun:test'
import type { ExtensionManifest } from '@4d/ide-extension-api'
import { useWorkbenchStore } from '../workbench-store'
import { useTerminalStore } from './terminal-store'

describe('terminal contributed profiles', () => {
  test('lists profiles from enabled manifests only', () => {
    const manifests: ExtensionManifest[] = [
      {
        id: 'ext.a',
        displayName: 'A',
        environments: ['desktop'],
        contributes: {
          terminal: {
            profiles: [{ id: 'ext.a.shell', title: 'Shell A', shell: '/bin/zsh' }],
          },
        },
      },
      {
        id: 'ext.b',
        displayName: 'B',
        environments: ['desktop'],
        contributes: {},
      },
    ]
    useWorkbenchStore.setState({ manifests })
    const profiles = useTerminalStore.getState().listContributedProfiles()
    expect(profiles).toEqual([
      {
        id: 'ext.a.shell',
        title: 'Shell A',
        shell: '/bin/zsh',
        extensionId: 'ext.a',
      },
    ])
  })
})
