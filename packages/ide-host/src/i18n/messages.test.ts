import { afterEach, describe, expect, test } from 'bun:test'
import { getIdeLocale, setIdeLocale, t, translateOr } from './messages'

describe('ide i18n', () => {
  afterEach(() => {
    setIdeLocale('en')
  })

  test('t uses the active locale', () => {
    setIdeLocale('de')
    expect(getIdeLocale()).toBe('de')
    expect(t('settings.navTitle')).toBe('Einstellungen')
    expect(t('settings.field.4d.lsp.autoStartLsp')).toBe('LSP automatisch starten')
    expect(t('appearance.switchingTitle')).toBe('Sprache wird gewechselt')
    setIdeLocale('nl')
    expect(t('welcome.goToFile')).toBe('Ga naar bestand')
    expect(t('output.title')).toBe('Uitvoer')
    expect(t('output.verbosity.verbose')).toBe('Uitgebreid')
    expect(t('extensions.chip.editors', { count: '1' })).toBe('1 editor')
    expect(t('workbench.gitHistory')).toBe('Git-geschiedenis')
    expect(t('palette.triggerPlaceholder')).toBe('Zoeken (⌘P of ⌘K)')
    expect(t('app.title')).toBe('4D Code')
    expect(t('explorer.deleteConfirmTitle')).toBe('Verwijderen')
    setIdeLocale('es')
    expect(t('explorer.open')).toBe('Abrir')
    expect(t('extensions.title')).toBe('Extensiones')
    expect(t('settings.field.4d.preferences.confirmCloseDirtyTab')).toBe(
      'Confirmar cierre de pestaña modificada'
    )
    expect(t('output.settingsTitle')).toBe('Salida')
    expect(t('extensions.reloadNow')).toBe('Recargar')
  })

  test('translateOr uses catalog entries and falls back for unknown keys', () => {
    setIdeLocale('fr')
    expect(translateOr('settings.section.4d.explorer', 'Explorer')).toBe('Explorateur')
    expect(translateOr('settings.section.user.unknown', 'Daylane')).toBe('Daylane')
  })
})
