export const nl: Partial<Record<string, string>> = {
  'catalog.loading': 'Wachten op language server / catalogus laden…',
  'catalog.ready': 'Projectcatalogus geladen',
  'catalog.reload': 'Catalogus herladen',
  'catalog.error.noProject': 'Geen project geopend — catalogus kan niet worden geladen.',
  'catalog.error.lspUnavailable':
    '4D language server werd niet op tijd klaar. Controleer de status en herlaad de catalogus.',
  'catalog.error.methodNotFound':
    'Language server ondersteunt database/catalog niet. Werk tool4d / 4D bij, of voer resources handmatig in.',
  'catalog.error.requestFailed': 'Projectcatalogus laden mislukt.',
  'catalog.error.requestFailedDetail': 'Projectcatalogus laden mislukt: {detail}',
}
