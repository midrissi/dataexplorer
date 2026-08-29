import { describe, expect, test } from 'bun:test'
import {
  ProjectManager,
  parseCatalogSummary,
  parseCatalogXml,
  parseSettingsXml,
  serializeSettingsXml,
} from './index'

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

describe('project paths', () => {
  test('resolves standard 4D layout with .4DProject inside Project/', async () => {
    const manager = new ProjectManager({
      fs: {
        readTextFile: async () => '',
        writeTextFile: async () => {},
        exists: async () => true,
        watch: () => ({ dispose: () => {} }),
        listDir: async (path) => {
          if (path.endsWith('/repo/apps/base')) {
            return [
              { name: 'Project', kind: 'directory' as const },
              { name: 'Resources', kind: 'directory' as const },
              { name: 'WebFolder', kind: 'directory' as const },
              { name: 'Data', kind: 'directory' as const },
            ]
          }
          if (path.endsWith('/Project/Sources/Classes')) {
            return [{ name: 'Agency.4dm', kind: 'file' as const }]
          }
          if (path.endsWith('/Project/Sources')) {
            return [{ name: 'Classes', kind: 'directory' as const }]
          }
          if (path.endsWith('/Project')) {
            return [
              { name: 'Cars.4DProject', kind: 'file' as const },
              { name: 'Sources', kind: 'directory' as const },
            ]
          }
          if (path.endsWith('/Resources') || path.endsWith('/WebFolder')) {
            return []
          }
          return []
        },
      },
    })

    const info = await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    expect(info.rootPath).toBe('/repo/apps/base')
    expect(info.projectDir).toBe('/repo/apps/base/Project')
    expect(info.sourcesPath).toBe('/repo/apps/base/Project/Sources')

    const tree = manager.getTree()
    expect(tree.map((node) => node.name)).toEqual(['Project', 'Resources', 'WebFolder'])
    expect(tree.some((node) => node.name === 'Sources')).toBe(false)
    const projectFolder = tree.find((node) => node.name === 'Project')
    expect(projectFolder?.children?.some((node) => node.name === 'Sources')).toBe(true)
  })

  test('hides excluded directories from the tree', async () => {
    const manager = new ProjectManager({
      fs: {
        readTextFile: async () => '',
        writeTextFile: async () => {},
        exists: async () => true,
        watch: () => ({ dispose: () => {} }),
        listDir: async (path) => {
          if (path.endsWith('/repo/apps/base')) {
            return [
              { name: 'Project', kind: 'directory' as const },
              { name: 'node_modules', kind: 'directory' as const },
              { name: '.git', kind: 'directory' as const },
            ]
          }
          if (path.endsWith('/Project')) {
            return [
              { name: 'Sources', kind: 'directory' as const },
              { name: 'node_modules', kind: 'directory' as const },
              { name: '.git', kind: 'directory' as const },
            ]
          }
          if (path.endsWith('/Project/Sources')) {
            return [{ name: 'Agency.4dm', kind: 'file' as const }]
          }
          return []
        },
      },
      getExcludeGlobs: () => ['**/node_modules/**', '**/.git/**'],
    })

    await manager.openProject('/repo/apps/base/Project/Cars.4DProject')
    const names = manager.getTree().map((node) => node.name)
    expect(names).toContain('Project')
    expect(names).not.toContain('node_modules')
    expect(names).not.toContain('.git')
  })
})
