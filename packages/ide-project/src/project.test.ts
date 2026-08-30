import { describe, expect, test } from 'bun:test'
import {
  ProjectManager,
  parseCatalogSummary,
  parseCatalogXml,
  parseSettingsXml,
  serializeSettingsXml,
} from './index'
import { DATABASE_METHODS } from './virtual-explorer-config'

const SAMPLE_SETTINGS = `<?xml version="1.0" encoding="UTF-8"?><preferences stamp="5">
  <com.4d>
    <web>
      <standalone_server>
        <configuration allow_ssl="false" publish_at_startup="true"/>
        <options>
          <cors enabled="true">
            <domain methods="GET" name="*"/>
          </cors>
        </options>
        <rest launch_at_startup="true"/>
      </standalone_server>
    </web>
  </com.4d>
</preferences>`

describe('settings xml', () => {
  test('parse and round-trip known flags', () => {
    const parsed = parseSettingsXml(SAMPLE_SETTINGS)
    expect(parsed.restEnabled).toBe(true)
    expect(parsed.corsEnabled).toBe(true)
    expect(parsed.publishAtStartup).toBe(true)
    const serialized = serializeSettingsXml({ ...parsed, restEnabled: false })
    expect(serialized).toContain('launch_at_startup="false"')
  })
})

describe('catalog xml', () => {
  test('parse tables and fields', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<base name="Demo">
  <table name="Agency" uuid="abc" id="1">
    <field name="ID" uuid="f1" type="4" id="1"/>
    <field name="name" uuid="f2" type="10" id="2"/>
  </table>
</base>`
    const catalog = parseCatalogXml(xml)
    expect(catalog.name).toBe('Demo')
    expect(catalog.tables).toHaveLength(1)
    expect(parseCatalogSummary(catalog).tables[0]?.fields).toEqual(['ID', 'name'])
  })
})

function mockFs(options: {
  exists?: (path: string) => boolean | Promise<boolean>
  listDir?: (path: string) => Promise<Array<{ name: string; kind: 'file' | 'directory' }>>
}) {
  return {
    readTextFile: async () => '',
    writeTextFile: async () => {},
    exists: async (path: string) => {
      if (options.exists) return options.exists(path)
      return true
    },
    mkdir: async () => {},
    remove: async () => {},
    rename: async () => {},
    copy: async () => {},
    watch: () => ({ dispose: () => {} }),
    listDir: options.listDir ?? (async () => []),
  }
}

describe('virtual explorer tree', () => {
  test('shows curated top-level entries and all database methods', async () => {
    const existing = new Set([
      '/repo/apps/base/Resources',
      '/repo/apps/base/WebFolder',
      '/repo/apps/base/Project/Notes',
      '/repo/apps/base/Project/Notes/Daylane.4dnotes',
      '/repo/apps/base/Project/Sources/Methods',
      '/repo/apps/base/Project/Sources/Classes',
      '/repo/apps/base/Project/Sources/catalog.4DCatalog',
      '/repo/apps/base/Project/Sources/dependencies.json',
      '/repo/apps/base/Project/Sources/settings.4DSettings',
      '/repo/apps/base/Project/Sources/folders.json',
      '/repo/apps/base/Project/Sources/Methods/dataInit.4dm',
      '/repo/apps/base/Project/Sources/Classes/Agency.4dm',
      '/repo/apps/base/Project/Sources/DatabaseMethods/onStartup.4dm',
    ])

    const manager = new ProjectManager({
      fs: mockFs({
        exists: (path) => existing.has(path.replace(/\\/g, '/')),
        listDir: async (path) => {
          const p = path.replace(/\\/g, '/')
          if (p.endsWith('/repo/apps/base')) {
            return [
              { name: 'Project', kind: 'directory' },
              { name: 'Resources', kind: 'directory' },
              { name: 'WebFolder', kind: 'directory' },
              { name: 'Data', kind: 'directory' },
            ]
          }
          if (p.endsWith('/Project/Notes')) {
            return [{ name: 'Daylane.4dnotes', kind: 'file' }]
          }
          if (p.endsWith('/Project/Sources/Classes')) {
            return [{ name: 'Agency.4dm', kind: 'file' }]
          }
          if (p.endsWith('/Project/Sources/Methods')) {
            return [{ name: 'dataInit.4dm', kind: 'file' }]
          }
          if (p.endsWith('/Project/Sources')) {
            return [
              { name: 'Classes', kind: 'directory' },
              { name: 'Methods', kind: 'directory' },
              { name: 'DatabaseMethods', kind: 'directory' },
              { name: 'catalog.4DCatalog', kind: 'file' },
              { name: 'dependencies.json', kind: 'file' },
              { name: 'settings.4DSettings', kind: 'file' },
              { name: 'folders.json', kind: 'file' },
            ]
          }
          if (p.endsWith('/Resources') || p.endsWith('/WebFolder') || p.endsWith('/Forms')) {
            return []
          }
          return []
        },
      }),
    })

    const info = await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    expect(info.rootPath).toBe('/repo/apps/base')

    const tree = manager.getTree()
    const names = tree.map((node) => node.name)
    expect(names).toContain('DatabaseMethods')
    expect(names).toContain('Methods')
    expect(names).toContain('Classes')
    expect(names).toContain('Resources')
    expect(names).toContain('WebFolder')
    expect(names).toContain('Notes')
    expect(names).toContain('catalog.4DCatalog')
    expect(names).toContain('roles.json')
    expect(names).toContain('HTTPHandlers.json')
    expect(names).not.toContain('Project')

    const notes = tree.find((node) => node.name === 'Notes')
    expect(notes?.children?.map((child) => child.name)).toContain('Daylane.4dnotes')

    const dbMethods = tree.find((node) => node.name === 'DatabaseMethods')
    expect(dbMethods?.children).toHaveLength(DATABASE_METHODS.length)
    expect(
      dbMethods?.children?.every((child) => child.labelKey?.startsWith('explorer.dbMethod.'))
    ).toBe(true)
    const onStartup = dbMethods?.children?.find((child) => child.name === 'onStartup.4dm')
    expect(onStartup?.exists).toBe(true)
    const onExit = dbMethods?.children?.find((child) => child.name === 'onExit.4dm')
    expect(onExit?.exists).toBe(false)

    const roles = tree.find((node) => node.name === 'roles.json')
    expect(roles?.exists).toBe(false)

    const methods = tree.find((node) => node.name === 'Methods')
    expect(methods?.exists).toBe(true)
    expect(methods?.children?.map((child) => child.name)).toContain('dataInit.4dm')
  })

  test('hides Notes when missing unless an extension contributes it', async () => {
    const manager = new ProjectManager({
      fs: mockFs({
        exists: () => false,
        listDir: async () => [],
      }),
    })
    await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    expect(manager.getTree().map((node) => node.name)).not.toContain('Notes')
  })

  test('shows contributed Notes as a ghost when missing on disk', async () => {
    const manager = new ProjectManager({
      fs: mockFs({
        exists: () => false,
        listDir: async () => [],
      }),
      getContributedExplorerFolders: () => [
        {
          kind: 'directory',
          name: 'Notes',
          path: 'Project/Notes',
          base: 'package',
          labelKey: 'explorer.folder.notes',
          after: 'WebFolder',
        },
      ],
    })
    await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    const names = manager.getTree().map((node) => node.name)
    expect(names).toContain('Notes')
    const notesIdx = names.indexOf('Notes')
    const firstFileIdx = manager.getTree().findIndex((node) => node.kind === 'file')
    expect(notesIdx).toBeGreaterThanOrEqual(0)
    expect(firstFileIdx).toBeGreaterThan(notesIdx)
    expect(manager.getTree().find((node) => node.name === 'Notes')?.exists).toBe(false)
  })

  test('orders root folders before files, alphabetically', async () => {
    const manager = new ProjectManager({
      fs: mockFs({
        exists: (path) => {
          const p = path.replace(/\\/g, '/')
          return (
            p.endsWith('/Sources/Methods') ||
            p.endsWith('/Sources/Classes') ||
            p.endsWith('/Sources/catalog.4DCatalog') ||
            p.endsWith('/scripts') ||
            p.endsWith('/Shared')
          )
        },
        listDir: async (path) => {
          const p = path.replace(/\\/g, '/')
          if (p.endsWith('/repo/apps/base')) {
            return [
              { name: 'Project', kind: 'directory' },
              { name: 'scripts', kind: 'directory' },
              { name: 'Shared', kind: 'directory' },
              { name: 'README.md', kind: 'file' },
            ]
          }
          if (p.endsWith('/Project/Sources')) {
            return [
              { name: 'Methods', kind: 'directory' },
              { name: 'Classes', kind: 'directory' },
              { name: 'catalog.4DCatalog', kind: 'file' },
            ]
          }
          return []
        },
      }),
    })

    await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    const tree = manager.getTree()
    const firstFile = tree.findIndex((node) => node.kind === 'file')
    expect(firstFile).toBeGreaterThan(0)
    expect(tree.slice(0, firstFile).every((node) => node.kind === 'directory')).toBe(true)
    expect(tree.slice(firstFile).every((node) => node.kind === 'file')).toBe(true)

    const folderNames = tree.filter((n) => n.kind === 'directory').map((n) => n.name)
    expect(folderNames.indexOf('scripts')).toBeLessThan(folderNames.indexOf('Shared'))
    expect(folderNames.indexOf('Classes')).toBeLessThan(folderNames.indexOf('Methods'))
    // Extra package folders must not sit below curated project files.
    expect(folderNames.indexOf('scripts')).toBeLessThan(
      tree.findIndex((n) => n.name === 'catalog.4DCatalog')
    )
  })

  test('hides excluded package-root directories from extras', async () => {
    const manager = new ProjectManager({
      fs: mockFs({
        exists: () => false,
        listDir: async (path) => {
          if (path.endsWith('/repo/apps/base')) {
            return [
              { name: 'Project', kind: 'directory' },
              { name: 'node_modules', kind: 'directory' },
              { name: '.git', kind: 'directory' },
            ]
          }
          return []
        },
      }),
      getExcludeGlobs: () => ['**/node_modules/**', '**/.git/**'],
    })

    await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    const names = manager.getTree().map((node) => node.name)
    expect(names).not.toContain('node_modules')
    expect(names).not.toContain('.git')
    expect(names).toContain('Methods')
  })
})
