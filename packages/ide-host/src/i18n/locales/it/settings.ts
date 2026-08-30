/** Settings, Output panel, and tool4d sessions. */
export const settings: Record<string, string> = {
  'settings.browse': 'Sfoglia…',
  'settings.addItem': 'Aggiungi elemento',
  'settings.removeItem': 'Rimuovi elemento',
  'settings.fileAssociation.path': 'Percorso',
  'settings.fileAssociation.language': 'Linguaggio',
  'settings.invalidTool4dPath': 'Il percorso non esiste o non è un binario tool4d valido',
  'settings.validTool4dPath': 'Binario tool4d valido',
  'settings.validatingPath': 'Verifica del percorso…',
  'settings.options': 'Opzioni',
  'settings.empty': 'Nessuna opzione configurabile per questa sezione.',
  'settings.navTitle': 'Impostazioni',
  'settings.selectSection': 'Seleziona una sezione delle impostazioni.',
  'settings.section.4d.preferences.general': 'Generale',
  'settings.section.4d.preferences.general.description':
    'Comportamento dell’editor e associazioni di file',
  'settings.section.4d.preferences.output': 'Output',
  'settings.section.4d.preferences.output.description': 'Verbosità dei log delle estensioni',
  'settings.section.4d.explorer': 'Esplora',
  'settings.section.4d.explorer.description': 'Esplora progetto',
  'settings.section.4d.lsp.tool4d': 'tool4d',
  'settings.section.4d.lsp.tool4d.description':
    'Percorso del binario e processi del language server',
  'settings.section.4d.method': 'Editor di metodi',
  'settings.section.4d.method.description': 'Editor di metodi 4D',
  'settings.section.4d.git': 'Git',
  'settings.section.4d.git.description': 'Git',
  'settings.section.4d.structure': 'Struttura',
  'settings.section.4d.structure.description': 'Editor di struttura',
  'settings.section.4d.ai': 'Assistente IA',
  'settings.section.4d.ai.description': 'Assistente IA',
  'settings.field.4d.lsp.tool4dPath': 'Percorso tool4d',
  'settings.field.4d.lsp.tool4dPath.description':
    'Percorso personalizzato a tool4d o tool4d.app (lasciare vuoto per il rilevamento automatico)',
  'settings.field.4d.lsp.autoStartLsp': 'Avvia LSP automaticamente',
  'settings.field.4d.lsp.autoStartLsp.description':
    'Avvia il language server all’apertura di un progetto',
  'settings.field.4d.lsp.outputVerbosity': 'Verbosità output',
  'settings.field.4d.lsp.outputVerbosity.description':
    'Quanto traffico LSP viene scritto nel pannello Output',
  'settings.field.4d.preferences.confirmCloseDirtyTab': 'Conferma chiusura scheda modificata',
  'settings.field.4d.preferences.confirmCloseDirtyTab.description':
    'Chiedi conferma prima di chiudere schede con modifiche non salvate',
  'settings.field.4d.preferences.enablePreview': 'Editor in anteprima',
  'settings.field.4d.preferences.enablePreview.description':
    'Apri i file dall’esplora in anteprima (clic); doppio clic per mantenere la scheda',
  'settings.field.4d.preferences.reopenLastProject': 'Riapri l’ultimo progetto',
  'settings.field.4d.preferences.reopenLastProject.description':
    'Riapri l’ultimo progetto all’avvio dell’IDE',
  'settings.field.4d.preferences.closeTabWhenFileRemoved':
    'Chiudi la scheda se il file viene rimosso',
  'settings.field.4d.preferences.closeTabWhenFileRemoved.description':
    'Chiudi la scheda dell’editor quando un file viene eliminato sul disco, invece di tenerla aperta come modificata',
  'settings.field.4d.preferences.fileAssociations': 'Associazioni di file',
  'settings.field.4d.preferences.fileAssociations.description':
    'Associa pattern glob a modalità di linguaggio',
  'settings.field.4d.explorer.excludeGlobs': 'Glob esclusi',
  'settings.field.4d.explorer.excludeGlobs.description':
    'Pattern glob di file e cartelle nascosti nell’albero (un pattern per riga).',
  'settings.field.4d.explorer.autoReveal': 'Rivela automaticamente',
  'settings.field.4d.explorer.autoReveal.description':
    'Rivela il file attivo nell’albero del progetto',
  'settings.field.4d.explorer.sortFoldersFirst': 'Cartelle prima',
  'settings.field.4d.explorer.sortFoldersFirst.description':
    'Ordina le cartelle prima dei file nell’albero',
  'settings.field.4d.explorer.indentGuides': 'Guide di indentazione',
  'settings.field.4d.explorer.indentGuides.description':
    'Mostra guide di indentazione verticali nell’albero del progetto',
  'settings.field.4d.explorer.indentSize': 'Dimensione indentazione',
  'settings.field.4d.explorer.indentSize.description':
    'Spaziatura orizzontale tra livelli annidati nell’albero del progetto',
  'settings.field.4d.method.formatOnSave': 'Formatta al salvataggio',
  'settings.field.4d.method.formatOnSave.description':
    'Formatta automaticamente i file .4dm al salvataggio',
  'settings.field.4d.method.minimap': 'Minimappa',
  'settings.field.4d.method.minimap.description': 'Mostra la minimappa dell’editor',
  'settings.field.4d.method.wordWrap': 'A capo automatico',
  'settings.field.4d.method.wordWrap.description':
    'A capo per le righe lunghe nell’editor di metodi',
  'settings.field.4d.git.path': 'Percorso',
  'settings.field.4d.git.path.description':
    'Percorso dell’eseguibile git (il nome base deve essere git).',
  'settings.field.4d.git.autofetchSeconds': 'Intervallo auto-fetch (s)',
  'settings.field.4d.git.autofetchSeconds.description':
    'Intervallo di auto-fetch in secondi (0 disattiva).',
  'settings.field.4d.git.confirmDiscard': 'Conferma scarto',
  'settings.field.4d.git.confirmDiscard.description':
    'Conferma prima di scartare le modifiche locali.',
  'settings.field.4d.git.confirmForcePush': 'Conferma force push',
  'settings.field.4d.git.confirmForcePush.description':
    'Conferma prima di un push force-with-lease.',
  'settings.field.4d.git.outputVerbosity': 'Verbosità output',
  'settings.field.4d.git.outputVerbosity.description':
    'Quanta attività Git CLI viene scritta nel pannello Output',
  'settings.field.4d.structure.showFieldTypes': 'Mostra tipi di campo',
  'settings.field.4d.structure.showFieldTypes.description':
    'Mostra i tipi di campo nell’editor di struttura',
  'settings.field.4d.ai.enabled': 'Attivato',
  'settings.field.4d.ai.enabled.description': 'Attiva la barra laterale dell’assistente IA',
  'settings.field.4d.ai.includeCatalogContext': 'Includi contesto catalogo',
  'settings.field.4d.ai.includeCatalogContext.description':
    'Includi un riepilogo del catalogo negli prompt IA per impostazione predefinita',
  'output.title': 'Output',
  'output.clear': 'Cancella output',
  'output.channelPlaceholder': 'Canale di output',
  'output.channelsSelected': '{count} canali',
  'output.emptyTitle': 'Nessun output ancora',
  'output.empty': 'I log delle estensioni appariranno qui quando scrivono su un canale di output.',
  'output.settingsTitle': 'Output',
  'output.settingsDescription': 'Scegli quanto scrive ciascuna estensione nel pannello Output.',
  'output.settingsEmpty': 'Nessuna estensione espone impostazioni di verbosità output.',
  'output.matrixLine': 'Canali',
  'output.matrixVerbosity': 'Verbosità',
  'output.payload': 'Payload del messaggio',
  'output.payloadTooLarge':
    'Payload troppo grande da espandere. Passa a verbosità Info o ispeziona un messaggio più piccolo.',
  'output.collapseAll': 'Comprimi tutto',
  'output.verbosity.off': 'Disattivato',
  'output.verbosity.info': 'Info',
  'output.verbosity.verbose': 'Dettagliato',
  'output.verbosity.trace': 'Trace',
  'output.verbosity.off.description': 'Nessun output',
  'output.verbosity.info.description': 'Eventi di alto livello ed errori',
  'output.verbosity.verbose.description': 'Ogni comando / messaggio con dettagli espandibili',
  'output.verbosity.trace.description': 'Traffico completo, inclusi i payload grezzi',
  'output.channel.lsp': 'Language server 4D',
  'tool4d.sessionsTitle': 'tool4d',
  'tool4d.sessionsDescription':
    'Un processo tool4d viene riutilizzato per progetto. Arresta le istanze orfane dopo un reload o se l’uso di memoria cresce.',
  'tool4d.sessionsPanel': 'Sessioni',
  'tool4d.sessionsUnavailable': 'La gestione delle sessioni tool4d richiede l’app desktop.',
  'tool4d.sessionsRefresh': 'Aggiorna',
  'tool4d.sessionsStart': 'Avvia',
  'tool4d.sessionsStartHint': 'Apri un progetto per avviare tool4d.',
  'tool4d.sessionsStopAll': 'Arresta tutto',
  'tool4d.sessionsStop': 'Arresta',
  'tool4d.sessionsEmpty': 'Nessun processo tool4d in esecuzione.',
  'tool4d.sessionsCurrent': 'Progetto corrente',
  'tool4d.sessionsRunning': 'In esecuzione',
  'tool4d.sessionsDead': 'Arrestato',
  'tool4d.sessionsPort': 'Porta {port}',
}
