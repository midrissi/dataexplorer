import { beforeEach, describe, expect, it } from 'bun:test'
import type { ExtensionManifest } from '@4d/ide-extension-api'
import { fileIconRegistry } from './file-icon-registry'

const explorerManifest: ExtensionManifest = {
  id: '4d.explorer',
  displayName: 'Explorer',
  contributes: {
    fileIcons: [
      { pattern: 'Sources/Classes/**', icon: 'braces', priority: 20, when: 'both' },
      { pattern: 'Sources/Methods/**', icon: 'function-square', priority: 20, when: 'both' },
      { pattern: '**/roles.json', icon: 'shield', priority: 30 },
      { pattern: '**/*.4dm', icon: 'file-code', priority: 1 },
    ],
  },
}

describe('fileIconRegistry', () => {
  beforeEach(() => {
    fileIconRegistry.clear()
    fileIconRegistry.registerManifest(explorerManifest)
  })

  it('resolves class method files differently from project methods', () => {
    expect(fileIconRegistry.resolve('Sources/Classes/Person.4dm', 'file')?.icon).toBe('braces')
    expect(fileIconRegistry.resolve('Sources/Methods/DoWork.4dm', 'file')?.icon).toBe(
      'function-square'
    )
  })

  it('matches roles.json anywhere under Sources', () => {
    expect(fileIconRegistry.resolve('Sources/roles.json', 'file')?.icon).toBe('shield')
  })

  it('uses higher priority over generic 4dm fallback', () => {
    expect(fileIconRegistry.resolve('Sources/Methods/Foo.4dm', 'file')?.icon).toBe(
      'function-square'
    )
  })

  it('matches directory entries when when is both', () => {
    expect(fileIconRegistry.resolve('Sources/Classes', 'directory')?.icon).toBe('braces')
  })
})
