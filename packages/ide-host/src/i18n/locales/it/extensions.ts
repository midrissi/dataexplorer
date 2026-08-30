/** Extension Manager. */
export const extensions: Record<string, string> = {
  'extensions.title': 'Estensioni',
  'extensions.description':
    'Attiva o disattiva le estensioni integrate, installa pacchetti locali e leggi il README.',
  'extensions.searchPlaceholder': 'Cerca estensioni…',
  'extensions.installFromFile': 'Installa da file…',
  'extensions.loadUnpacked': 'Carica cartella non pacchettizzata…',
  'extensions.installFailed': 'Installazione non riuscita',
  'extensions.unpackedPrepareFailed':
    'Impossibile compilare l’estensione non pacchettizzata «{name}»: {error}',
  'extensions.dev': 'Dev',
  'extensions.unpackedFolder': 'Cartella',
  'extensions.unpackedHint':
    'Monitoraggio di dist/ — ricostruisci con `4dext build` (o pack) dopo le modifiche alle sorgenti.',
  'extensions.unpackedDesktopOnly':
    'Il caricamento di estensioni non pacchettizzate richiede 4D Code desktop.',
  'extensions.unpackedMissingBuild':
    'Manca dist/extension.js. Compila una volta la cartella, poi ricarica.',
  'extensions.reloadTitle': 'Ricarica richiesta',
  'extensions.reloadRequired': 'Ricarica 4D Code per applicare le modifiche alle estensioni.',
  'extensions.reloadNow': 'Ricarica',
  'extensions.empty': 'Nessuna estensione corrisponde alla ricerca.',
  'extensions.emptySearchTitle': 'Nessun risultato',
  'extensions.emptySearch':
    'Niente corrisponde a «{query}». Prova un altro termine o cancella la ricerca.',
  'extensions.emptyFilterTitle': 'Niente in questo filtro',
  'extensions.emptyFilter':
    'Nessuna estensione {filter} al momento. Passa a Tutte per vedere tutto.',
  'extensions.emptyCatalogTitle': 'Nessuna estensione',
  'extensions.emptyCatalog':
    'Installa un pacchetto .4de o carica una cartella non pacchettizzata per aggiungere funzionalità a 4D Code.',
  'extensions.clearSearch': 'Cancella ricerca',
  'extensions.clearFilter': 'Mostra tutte',
  'extensions.selectHint': 'Seleziona un’estensione per vedere i dettagli.',
  'extensions.selectHintTitle': 'Scegli un’estensione',
  'extensions.selectHintBody':
    'Selezionane una dall’elenco per leggere README, contributi e impostazioni.',
  'extensions.readme': 'README',
  'extensions.details': 'Dettagli',
  'extensions.contributions': 'Contributi',
  'extensions.noContributions': 'Questa estensione non dichiara contributi.',
  'extensions.noReadme': 'Nessun README disponibile per questa estensione.',
  'extensions.surfaceCrashTitle': 'L’estensione «{id}» si è bloccata',
  'extensions.surfaceCrashBody':
    'Questo contributo non è riuscito durante il rendering. Il resto di 4D Code non è influenzato.',
  'extensions.surfaceCrashRetry': 'Riprova',
  'extensions.activateFailed': 'L’estensione «{name}» non è riuscita ad attivarsi.',
  'extensions.builtin': 'Integrata',
  'extensions.native': 'Nativa',
  'extensions.enable': 'Attiva estensione',
  'extensions.disable': 'Disattiva estensione',
  'extensions.enabled': 'Attivata',
  'extensions.disabled': 'Disattivata',
  'extensions.required': 'Obbligatoria',
  'extensions.uninstall': 'Disinstalla',
  'extensions.uninstallConfirmTitle': 'Disinstalla estensione',
  'extensions.uninstallConfirmDescription':
    'Disinstallare «{name}»? Dovrai reinstallare il pacchetto per usarla di nuovo.',
  'extensions.cannotOverwriteBuiltin':
    'Impossibile sostituire un’estensione integrata con lo stesso id.',
  'extensions.filterAll': 'Tutte',
  'extensions.filterEnabled': 'Attivate',
  'extensions.filterDisabled': 'Disattivate',
  'extensions.filterGroup': 'Filtra per stato',
  'extensions.count': '{count} visualizzate',
  'extensions.publisher': 'Editore',
  'extensions.version': 'Versione',
  'extensions.local': 'Locale',
  'extensions.sectionRequired': 'Obbligatorie',
  'extensions.sectionInstalled': 'Installate',
  'extensions.status': 'Stato',
  'extensions.source': 'Origine',
  'extensions.icon': 'Icona',
  'extensions.files': 'File',
  'extensions.installation': 'Installazione',
  'extensions.identifier': 'Identificatore',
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
    'Questa estensione non supporta l’ambiente 4D Code attuale e non può essere attivata.',
  'extensions.environments': 'Ambienti',
  'extensions.dependsOn': 'Dipende da',
  'extensions.dependencyCycle':
    'L’estensione «{id}» è in un ciclo di dipendenze e non è stata attivata.',
  'extensions.dependencyBlocked':
    'L’estensione «{id}» non è stata attivata perché manca o è disabilitata una dipendenza richiesta.',
  'extensions.disableDependentsTitle': 'Disabilitare le estensioni dipendenti?',
  'extensions.disableDependentsDescription':
    'Disabilitare «{name}» disabiliterà anche: {dependents}. Ricarica 4D Code per applicare.',
}
