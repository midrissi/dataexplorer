import { beforeEach, describe, expect, it } from 'bun:test'
import type { ExtensionManifest } from '@4d/ide-extension-api'
import { fileIconRegistry } from '../../../packages/ide-host/src/services/file-icon-registry'
import { COMMON_FILE_ICONS } from './common-file-icons'
import { FOURD_PROJECT_FILE_ICONS } from './fourd-file-icons'
import { MEDIA_FILE_ICONS } from './media-file-icons'

const iconsManifest: ExtensionManifest = {
  id: '4d.icons',
  displayName: 'File Icons',
  environments: ['browser', 'desktop'],
  contributes: {
    fileIcons: [...MEDIA_FILE_ICONS, ...COMMON_FILE_ICONS, ...FOURD_PROJECT_FILE_ICONS],
  },
}

describe('4d.icons file icons', () => {
  beforeEach(() => {
    fileIconRegistry.clear()
    fileIconRegistry.registerManifest(iconsManifest)
  })

  it('resolves git files and folders', () => {
    expect(fileIconRegistry.resolve('.gitignore', 'file')?.icon).toBe('git-branch')
    expect(fileIconRegistry.resolve('Resources/dataInit/.gitkeep', 'file')?.icon).toBe('git-branch')
    expect(fileIconRegistry.resolve('.gitattributes', 'file')?.icon).toBe('git-branch')
    expect(fileIconRegistry.resolve('.git', 'directory')?.icon).toBe('folder-git')
  })

  it('resolves package and env files', () => {
    expect(fileIconRegistry.resolve('package.json', 'file')?.icon).toBe('package')
    expect(fileIconRegistry.resolve('apps/web/package.json', 'file')?.icon).toBe('package')
    expect(fileIconRegistry.resolve('node_modules', 'directory')?.icon).toBe('boxes')
    expect(fileIconRegistry.resolve('.env', 'file')?.icon).toBe('key-round')
    expect(fileIconRegistry.resolve('.env.local', 'file')?.icon).toBe('key-round')
    expect(fileIconRegistry.resolve('config.env', 'file')?.icon).toBe('key-round')
  })

  it('resolves IDE and AI folders', () => {
    expect(fileIconRegistry.resolve('.4dcode', 'directory')?.icon).toBe('folder-cog')
    expect(fileIconRegistry.resolve('.4dcode/settings.json', 'file')?.icon).toBe('settings')
    expect(fileIconRegistry.resolve('.agents', 'directory')?.icon).toBe('bot')
    expect(fileIconRegistry.resolve('.claude', 'directory')?.icon).toBe('bot')
    expect(fileIconRegistry.resolve('.github', 'directory')?.icon).toBe('folder-git')
    expect(fileIconRegistry.resolve('.vscode', 'directory')?.icon).toBe('folder-cog')
  })

  it('resolves Documentation, Components, Plugins, and tooling folders', () => {
    expect(fileIconRegistry.resolve('Documentation', 'directory')?.icon).toBe('book-open')
    expect(fileIconRegistry.resolve('Documentation/Classes', 'directory')?.icon).toBe('book-open')
    expect(fileIconRegistry.resolve('Components', 'directory')?.icon).toBe('component')
    expect(fileIconRegistry.resolve('Plugins', 'directory')?.icon).toBe('plug')
    expect(fileIconRegistry.resolve('scripts', 'directory')?.icon).toBe('square-terminal')
    expect(fileIconRegistry.resolve('tools', 'directory')?.icon).toBe('wrench')
    expect(fileIconRegistry.resolve('Shared', 'directory')?.icon).toBe('share-2')
  })

  it('resolves web language files without beating named 4D JSON', () => {
    expect(fileIconRegistry.resolve('index.html', 'file')?.icon).toBe('code-xml')
    expect(fileIconRegistry.resolve('styles.css', 'file')?.icon).toBe('palette')
    expect(fileIconRegistry.resolve('app.js', 'file')?.icon).toBe('file-code')
    expect(fileIconRegistry.resolve('main.ts', 'file')?.icon).toBe('file-code')
    expect(fileIconRegistry.resolve('__trigger_gen.py', 'file')?.icon).toBe('file-code')
    expect(fileIconRegistry.resolve('report.txt', 'file')?.icon).toBe('scroll-text')
    expect(fileIconRegistry.resolve('.cursorrules', 'file')?.icon).toBe('file-cog')
    expect(fileIconRegistry.resolve('CLAUDE.md', 'file')?.icon).toBe('bot')
    expect(fileIconRegistry.resolve('data.json', 'file')?.icon).toBe('file-json')
    expect(fileIconRegistry.resolve('Sources/roles.json', 'file')?.icon).toBe('shield')
    expect(fileIconRegistry.resolve('AIProviders.json.example', 'file')?.icon).toBe('sparkles')
  })

  it('resolves .4dbase component packages', () => {
    expect(fileIconRegistry.resolve('Components/4D SVG.4dbase', 'directory')?.icon).toBe('box')
    expect(fileIconRegistry.resolve('Plugins/Something.4dbase', 'directory')?.icon).toBe('box')
  })

  it('resolves nested 4dbase / bundle contents', () => {
    expect(fileIconRegistry.resolve('Components/Build4D.4dbase/Project', 'directory')?.icon).toBe(
      'file-box'
    )
    expect(fileIconRegistry.resolve('Components/Build4D.4dbase/Resources', 'directory')?.icon).toBe(
      'image'
    )
    expect(fileIconRegistry.resolve('Components/Build4D.4dbase/Settings', 'directory')?.icon).toBe(
      'settings'
    )
    expect(
      fileIconRegistry.resolve('Components/4D Widgets.4dbase/Contents', 'directory')?.icon
    ).toBe('app-window')
    expect(
      fileIconRegistry.resolve('Components/4D Widgets.4dbase/Contents/_CodeSignature', 'directory')
        ?.icon
    ).toBe('folder-lock')
    expect(
      fileIconRegistry.resolve(
        'Components/4D ViewPro.4dbase/Contents/Resources/en.lproj',
        'directory'
      )?.icon
    ).toBe('languages')
    expect(
      fileIconRegistry.resolve('Components/4D ViewPro.4dbase/Contents/4D ViewPro.4DZ', 'file')?.icon
    ).toBe('archive')
    expect(fileIconRegistry.resolve('Components/Build4D.4dbase/Info.plist', 'file')?.icon).toBe(
      'file-cog'
    )
    expect(
      fileIconRegistry.resolve(
        'Components/4D ViewPro.4dbase/Contents/Resources/InfoPlist.strings',
        'file'
      )?.icon
    ).toBe('file-cog')
    expect(
      fileIconRegistry.resolve(
        'Components/4D ViewPro.4dbase/Contents/Resources/schemas',
        'directory'
      )?.icon
    ).toBe('database')
    expect(
      fileIconRegistry.resolve('Components/4D ViewPro.4dbase/Contents/Resources/ui', 'directory')
        ?.icon
    ).toBe('layout-grid')
  })

  it('resolves common project folders like tests and images', () => {
    expect(fileIconRegistry.resolve('tests', 'directory')?.icon).toBe('flask-conical')
    expect(fileIconRegistry.resolve('apps/web/__tests__', 'directory')?.icon).toBe('flask-conical')
    expect(fileIconRegistry.resolve('e2e', 'directory')?.icon).toBe('flask-conical')
    expect(fileIconRegistry.resolve('Images', 'directory')?.icon).toBe('images')
    expect(fileIconRegistry.resolve('Resources/img', 'directory')?.icon).toBe('images')
    expect(fileIconRegistry.resolve('assets', 'directory')?.icon).toBe('images')
    expect(fileIconRegistry.resolve('fonts', 'directory')?.icon).toBe('type')
    expect(fileIconRegistry.resolve('docs', 'directory')?.icon).toBe('book-open')
    expect(fileIconRegistry.resolve('locales', 'directory')?.icon).toBe('languages')
    expect(fileIconRegistry.resolve('src', 'directory')?.icon).toBe('library')
    expect(fileIconRegistry.resolve('dist', 'directory')?.icon).toBe('package-2')
    expect(fileIconRegistry.resolve('coverage', 'directory')?.icon).toBe('gauge')
    expect(fileIconRegistry.resolve('templates', 'directory')?.icon).toBe('layout-template')
  })
})
