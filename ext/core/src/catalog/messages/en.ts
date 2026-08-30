export const en: Record<string, string> = {
  'catalog.loading': 'Waiting for language server / loading catalog…',
  'catalog.ready': 'Project catalog loaded',
  'catalog.reload': 'Reload catalog',
  'catalog.error.noProject': 'No project is open — cannot load the catalog.',
  'catalog.error.lspUnavailable':
    '4D language server did not become ready in time. Check the language server status, then reload the catalog.',
  'catalog.error.methodNotFound':
    'Language server does not support database/catalog. Update tool4d / 4D, or enter resources manually.',
  'catalog.error.requestFailed': 'Failed to load the project catalog.',
  'catalog.error.requestFailedDetail': 'Failed to load the project catalog: {detail}',
}
