export const it: Partial<Record<string, string>> = {
  'catalog.loading': 'In attesa del language server / caricamento catalogo…',
  'catalog.ready': 'Catalogo progetto caricato',
  'catalog.reload': 'Ricarica catalogo',
  'catalog.error.noProject': 'Nessun progetto aperto — impossibile caricare il catalogo.',
  'catalog.error.lspUnavailable':
    'Il language server 4D non è diventato pronto in tempo. Controlla lo stato, poi ricarica il catalogo.',
  'catalog.error.methodNotFound':
    'Il language server non supporta database/catalog. Aggiorna tool4d / 4D, oppure inserisci le risorse manualmente.',
  'catalog.error.requestFailed': 'Caricamento del catalogo progetto non riuscito.',
  'catalog.error.requestFailedDetail': 'Caricamento del catalogo progetto non riuscito: {detail}',
}
