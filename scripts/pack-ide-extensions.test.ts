import { describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { listExtensionPackDirs } from './pack-ide-extensions'

const extRoot = join(import.meta.dir, '..', 'ext')

describe('listExtensionPackDirs', () => {
  test('finds every ext workspace that can pack a .4de', async () => {
    const dirs = await listExtensionPackDirs(extRoot)
    expect(dirs).toEqual([
      '4d-lsp',
      'cline',
      'core',
      'daylane',
      'explorer',
      'git',
      'icons',
      'method',
      'preferences',
      'project-settings',
      'structure',
    ])
  })
})
