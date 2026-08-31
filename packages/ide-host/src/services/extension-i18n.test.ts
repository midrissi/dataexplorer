import { afterEach, describe, expect, test } from 'bun:test'
import { setIdeLocale } from '../i18n/messages'
import {
  resolveExtensionReadme,
  resolveExtensionText,
  setManifestMessages,
  translateExtensionMessage,
  unregisterExtensionMessages,
} from './extension-i18n'

describe('extension i18n', () => {
  afterEach(() => {
    setIdeLocale('en')
    setManifestMessages('demo.ext', undefined)
    unregisterExtensionMessages('demo.ext')
  })

  test('resolves manifest catalogs without runtime register', () => {
    setManifestMessages('demo.ext', {
      en: { 'meta.displayName': 'Demo' },
      fr: { 'meta.displayName': 'Démo' },
    })
    setIdeLocale('fr')
    expect(translateExtensionMessage('demo.ext', 'meta.displayName')).toBe('Démo')
    expect(resolveExtensionText('demo.ext', 'Source Control')).toBe('Source Control')
  })

  test('resolveExtensionReadme prefers locale README files then English', () => {
    setIdeLocale('nl')
    expect(
      resolveExtensionReadme({
        id: 'demo.ext',
        readme: '# English',
        readmeLocales: { nl: '# Nederlands' },
      })
    ).toBe('# Nederlands')
    setIdeLocale('de')
    expect(
      resolveExtensionReadme({
        id: 'demo.ext',
        readme: '# English',
        files: { 'README.fr.md': '# Français' },
      })
    ).toBe('# English')
    setIdeLocale('fr')
    expect(
      resolveExtensionReadme({
        id: 'demo.ext',
        readme: '# English',
        files: { 'README.fr.md': '# Français' },
      })
    ).toBe('# Français')
  })

  test('resolveExtensionReadme falls back to catalog readme when no files', () => {
    setManifestMessages('demo.ext', {
      en: { readme: '# Catalog EN' },
      fr: { readme: '# Catalog FR' },
    })
    setIdeLocale('fr')
    expect(resolveExtensionReadme({ id: 'demo.ext' })).toBe('# Catalog FR')
    expect(
      resolveExtensionReadme({
        id: 'demo.ext',
        readme: '# File EN',
        readmeLocales: { fr: '# File FR' },
      })
    ).toBe('# File FR')
  })

  test('resolves from an inline catalog before install registration', () => {
    setIdeLocale('en')
    expect(
      resolveExtensionText('user.cline', 'meta.displayName', undefined, 'en', {
        en: { 'meta.displayName': 'Cline', 'settings.apiKey': 'API key' },
      })
    ).toBe('Cline')
    expect(
      translateExtensionMessage('user.cline', 'settings.apiKey', undefined, 'en', {
        en: { 'settings.apiKey': 'API key' },
      })
    ).toBe('API key')
  })
})
