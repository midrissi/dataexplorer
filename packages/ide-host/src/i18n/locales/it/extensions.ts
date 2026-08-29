/** Extension Manager. */
export const extensions: Record<string, string> = {
  'extensions.chip.sidebar': '{count} barra laterale',
  'extensions.chip.panel': '{count} pannello',
  'extensions.chip.editors': '{count} editor',
  'extensions.chip.commands': '{count} comandi',
  'extensions.chip.languages': '{count} linguaggi',
  'extensions.chip.lsp': '{count} LSP',
  'extensions.chip.settings': '{count} impostazioni',
  'extensions.desktopOnly': 'Solo desktop',
  'extensions.browserOnly': 'Solo browser',
  'extensions.unsupportedHost': 'Non disponibile qui',
  'extensions.unsupportedHostHint':
    'Questa estensione non supporta l’ambiente IDE attuale e non può essere attivata.',
  'extensions.environments': 'Ambienti',
  'extensions.dependsOn': 'Dipende da',
  'extensions.dependencyCycle':
    'L’estensione “{id}” è in un ciclo di dipendenze e non è stata attivata.',
  'extensions.dependencyBlocked':
    'L’estensione “{id}” non è stata attivata perché manca o è disabilitata una dipendenza richiesta.',
  'extensions.disableDependentsTitle': 'Disabilitare le estensioni dipendenti?',
  'extensions.disableDependentsDescription':
    'Disabilitando “{name}” verranno disabilitate anche: {dependents}. Ricarica l’IDE per applicare.',
}
