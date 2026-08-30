/** Extension Manager. */
export const extensions: Record<string, string> = {
  'extensions.title': 'Extensions',
  'extensions.description':
    'Activez ou désactivez les extensions intégrées, installez des packages locaux et lisez le README.',
  'extensions.searchPlaceholder': 'Rechercher des extensions…',
  'extensions.installFromFile': 'Installer depuis un fichier…',
  'extensions.loadUnpacked': 'Charger un dossier non empaqueté…',
  'extensions.installFailed': 'Échec de l’installation',
  'extensions.unpackedPrepareFailed':
    'Impossible de construire l’extension non empaquetée « {name} » : {error}',
  'extensions.dev': 'Dev',
  'extensions.unpackedFolder': 'Dossier',
  'extensions.unpackedHint':
    'Surveillance de dist/ — reconstruisez avec `4dext build` (ou pack) après modification des sources.',
  'extensions.unpackedDesktopOnly':
    'Le chargement d’extensions non empaquetées nécessite 4D Code desktop.',
  'extensions.unpackedMissingBuild':
    'dist/extension.js manquant. Construisez une fois le dossier, puis rechargez.',
  'extensions.reloadTitle': 'Rechargement requis',
  'extensions.reloadRequired': 'Rechargez 4D Code pour appliquer les changements d’extensions.',
  'extensions.reloadNow': 'Recharger',
  'extensions.empty': 'Aucune extension ne correspond à votre recherche.',
  'extensions.emptySearchTitle': 'Aucun résultat',
  'extensions.emptySearch':
    'Rien ne correspond à « {query} ». Essayez un autre terme ou effacez la recherche.',
  'extensions.emptyFilterTitle': 'Rien dans ce filtre',
  'extensions.emptyFilter':
    'Aucune extension {filter} pour le moment. Passez à Tout pour tout afficher.',
  'extensions.emptyCatalogTitle': 'Aucune extension',
  'extensions.emptyCatalog':
    'Installez un package .4de ou chargez un dossier non empaqueté pour ajouter des capacités à 4D Code.',
  'extensions.clearSearch': 'Effacer la recherche',
  'extensions.clearFilter': 'Tout afficher',
  'extensions.selectHint': 'Sélectionnez une extension pour voir les détails.',
  'extensions.selectHintTitle': 'Choisir une extension',
  'extensions.selectHintBody':
    'Sélectionnez-en une dans la liste pour lire son README, ses contributions et ses paramètres.',
  'extensions.readme': 'README',
  'extensions.details': 'Détails',
  'extensions.contributions': 'Contributions',
  'extensions.noContributions': 'Cette extension ne déclare aucune contribution.',
  'extensions.noReadme': 'Aucun README n’est disponible pour cette extension.',
  'extensions.surfaceCrashTitle': 'L’extension « {id} » a planté',
  'extensions.surfaceCrashBody':
    'Cette contribution a échoué pendant le rendu. Le reste de 4D Code n’est pas affecté.',
  'extensions.surfaceCrashRetry': 'Réessayer',
  'extensions.activateFailed': 'L’extension « {name} » n’a pas pu s’activer.',
  'extensions.builtin': 'Intégrée',
  'extensions.native': 'Natif',
  'extensions.enable': 'Activer l’extension',
  'extensions.disable': 'Désactiver l’extension',
  'extensions.enabled': 'Activée',
  'extensions.disabled': 'Désactivée',
  'extensions.required': 'Requise',
  'extensions.uninstall': 'Désinstaller',
  'extensions.uninstallConfirmTitle': 'Désinstaller l’extension',
  'extensions.uninstallConfirmDescription':
    'Désinstaller « {name} » ? Vous devrez réinstaller le package pour l’utiliser à nouveau.',
  'extensions.cannotOverwriteBuiltin':
    'Impossible de remplacer une extension intégrée portant le même id.',
  'extensions.filterAll': 'Toutes',
  'extensions.filterEnabled': 'Activées',
  'extensions.filterDisabled': 'Désactivées',
  'extensions.filterGroup': 'Filtrer par statut',
  'extensions.count': '{count} affichée(s)',
  'extensions.publisher': 'Éditeur',
  'extensions.version': 'Version',
  'extensions.local': 'Local',
  'extensions.sectionRequired': 'Requises',
  'extensions.sectionInstalled': 'Installées',
  'extensions.status': 'Statut',
  'extensions.source': 'Source',
  'extensions.icon': 'Icône',
  'extensions.files': 'Fichiers',
  'extensions.installation': 'Installation',
  'extensions.identifier': 'Identifiant',
  'extensions.chip.sidebar': '{count} barre latérale',
  'extensions.chip.panel': '{count} panneau',
  'extensions.chip.editors': '{count} éditeur',
  'extensions.chip.commands': '{count} commandes',
  'extensions.chip.languages': '{count} langages',
  'extensions.chip.lsp': '{count} LSP',
  'extensions.chip.settings': '{count} paramètres',
  'extensions.desktopOnly': 'Bureau uniquement',
  'extensions.browserOnly': 'Navigateur uniquement',
  'extensions.unsupportedHost': 'Indisponible ici',
  'extensions.unsupportedHostHint':
    'Cette extension ne prend pas en charge l’environnement 4D Code actuel et ne peut pas être activée.',
  'extensions.environments': 'Environnements',
  'extensions.dependsOn': 'Dépend de',
  'extensions.dependencyCycle':
    'L’extension « {id} » est dans un cycle de dépendances et n’a pas été activée.',
  'extensions.dependencyBlocked':
    'L’extension « {id} » n’a pas été activée car une dépendance requise est absente ou désactivée.',
  'extensions.disableDependentsTitle': 'Désactiver les extensions dépendantes ?',
  'extensions.disableDependentsDescription':
    'Désactiver « {name} » désactivera aussi : {dependents}. Rechargez 4D Code pour appliquer.',
}
