export const fr: Partial<Record<string, string>> = {
  'catalog.loading': 'En attente du serveur de langage / chargement du catalogue…',
  'catalog.ready': 'Catalogue projet chargé',
  'catalog.reload': 'Recharger le catalogue',
  'catalog.error.noProject': 'Aucun projet ouvert — impossible de charger le catalogue.',
  'catalog.error.lspUnavailable':
    'Le serveur de langage 4D n’est pas devenu prêt à temps. Vérifiez son état, puis rechargez le catalogue.',
  'catalog.error.methodNotFound':
    'Le serveur de langage ne prend pas en charge database/catalog. Mettez à jour tool4d / 4D, ou saisissez les ressources manuellement.',
  'catalog.error.requestFailed': 'Échec du chargement du catalogue projet.',
  'catalog.error.requestFailedDetail': 'Échec du chargement du catalogue projet : {detail}',
}
