export const de: Partial<Record<string, string>> = {
  'catalog.loading': 'Warten auf Language Server / Katalog wird geladen…',
  'catalog.ready': 'Projektkatalog geladen',
  'catalog.reload': 'Katalog neu laden',
  'catalog.error.noProject': 'Kein Projekt geöffnet — Katalog kann nicht geladen werden.',
  'catalog.error.lspUnavailable':
    '4D Language Server wurde nicht rechtzeitig bereit. Status prüfen, dann Katalog neu laden.',
  'catalog.error.methodNotFound':
    'Language Server unterstützt database/catalog nicht. tool4d / 4D aktualisieren oder Ressourcen manuell eingeben.',
  'catalog.error.requestFailed': 'Projektkatalog konnte nicht geladen werden.',
  'catalog.error.requestFailedDetail': 'Projektkatalog konnte nicht geladen werden: {detail}',
}
