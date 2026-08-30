/** Settings, Output panel, and tool4d sessions. */
export const settings: Record<string, string> = {
  'settings.browse': 'Parcourir…',
  'settings.addItem': 'Ajouter un élément',
  'settings.removeItem': 'Supprimer l’élément',
  'settings.fileAssociation.path': 'Chemin',
  'settings.fileAssociation.language': 'Langage',
  'settings.invalidTool4dPath': 'Le chemin n’existe pas ou n’est pas un binaire tool4d valide',
  'settings.validTool4dPath': 'Binaire tool4d valide',
  'settings.validatingPath': 'Vérification du chemin…',
  'settings.options': 'Options',
  'settings.empty': 'Aucune option configurable pour cette section.',
  'settings.navTitle': 'Réglages',
  'settings.selectSection': 'Sélectionnez une section de réglages.',
  'settings.section.4d.preferences.general': 'Général',
  'settings.section.4d.preferences.general.description':
    'Comportement de l’éditeur et associations de fichiers',
  'settings.section.4d.preferences.output': 'Sortie',
  'settings.section.4d.preferences.output.description': 'Verbosité des journaux d’extensions',
  'settings.section.4d.explorer': 'Explorateur',
  'settings.section.4d.explorer.description': 'Explorateur de projet',
  'settings.section.4d.lsp.tool4d': 'tool4d',
  'settings.section.4d.lsp.tool4d.description':
    'Chemin du binaire et processus du serveur de langage',
  'settings.section.4d.method': 'Éditeur de méthodes',
  'settings.section.4d.method.description': 'Éditeur de méthodes 4D',
  'settings.section.4d.git': 'Git',
  'settings.section.4d.git.description': 'Git',
  'settings.section.4d.structure': 'Structure',
  'settings.section.4d.structure.description': 'Éditeur de structure',
  'settings.section.4d.ai': 'Assistant IA',
  'settings.section.4d.ai.description': 'Assistant IA',
  'settings.field.4d.lsp.tool4dPath': 'Chemin tool4d',
  'settings.field.4d.lsp.tool4dPath.description':
    'Chemin personnalisé vers tool4d ou tool4d.app (laisser vide pour la découverte automatique)',
  'settings.field.4d.lsp.autoStartLsp': 'Démarrer le LSP automatiquement',
  'settings.field.4d.lsp.autoStartLsp.description':
    'Démarrer le serveur de langage à l’ouverture d’un projet',
  'settings.field.4d.lsp.outputVerbosity': 'Verbosité de sortie',
  'settings.field.4d.lsp.outputVerbosity.description':
    'Volume de trafic LSP écrit dans le panneau Sortie',
  'settings.field.4d.preferences.confirmCloseDirtyTab':
    'Confirmer la fermeture des onglets modifiés',
  'settings.field.4d.preferences.confirmCloseDirtyTab.description':
    'Demander confirmation avant de fermer des onglets avec des modifications non enregistrées',
  'settings.field.4d.preferences.enablePreview': 'Éditeurs en aperçu',
  'settings.field.4d.preferences.enablePreview.description':
    'Ouvrir les fichiers depuis l’explorateur en aperçu (simple clic) ; double-cliquer pour conserver l’onglet',
  'settings.field.4d.preferences.reopenLastProject': 'Rouvrir le dernier projet',
  'settings.field.4d.preferences.reopenLastProject.description':
    'Rouvrir le dernier projet au démarrage de l’IDE',
  'settings.field.4d.preferences.closeTabWhenFileRemoved':
    'Fermer l’onglet si le fichier est supprimé',
  'settings.field.4d.preferences.closeTabWhenFileRemoved.description':
    'Fermer l’onglet d’édition lorsqu’un fichier est supprimé sur le disque, au lieu de le conserver comme modifié',
  'settings.field.4d.preferences.fileAssociations': 'Associations de fichiers',
  'settings.field.4d.preferences.fileAssociations.description':
    'Associer des motifs glob à des modes de langage',
  'settings.field.4d.explorer.excludeGlobs': 'Globs exclus',
  'settings.field.4d.explorer.excludeGlobs.description':
    'Motifs glob des fichiers et dossiers masqués dans l’arbre du projet (un par ligne).',
  'settings.field.4d.explorer.autoReveal': 'Révéler automatiquement',
  'settings.field.4d.explorer.autoReveal.description':
    'Révéler le fichier actif dans l’arbre du projet',
  'settings.field.4d.explorer.sortFoldersFirst': 'Dossiers en premier',
  'settings.field.4d.explorer.sortFoldersFirst.description':
    'Trier les dossiers avant les fichiers dans l’arbre',
  'settings.field.4d.explorer.indentGuides': 'Guides d’indentation',
  'settings.field.4d.explorer.indentGuides.description':
    'Afficher les guides d’indentation verticaux dans l’arbre du projet',
  'settings.field.4d.explorer.indentSize': 'Taille d’indentation',
  'settings.field.4d.explorer.indentSize.description':
    'Espacement horizontal entre les niveaux imbriqués dans l’arbre du projet',
  'settings.field.4d.method.formatOnSave': 'Formater à l’enregistrement',
  'settings.field.4d.method.formatOnSave.description':
    'Formater automatiquement les fichiers .4dm à l’enregistrement',
  'settings.field.4d.method.minimap': 'Minicarte',
  'settings.field.4d.method.minimap.description': 'Afficher la minicarte de l’éditeur',
  'settings.field.4d.method.wordWrap': 'Retour à la ligne',
  'settings.field.4d.method.wordWrap.description':
    'Revenir à la ligne pour les longues lignes dans l’éditeur de méthodes',
  'settings.field.4d.git.path': 'Chemin',
  'settings.field.4d.git.path.description':
    'Chemin vers l’exécutable git (le nom de base doit être git).',
  'settings.field.4d.git.autofetchSeconds': 'Intervalle d’auto-fetch (s)',
  'settings.field.4d.git.autofetchSeconds.description':
    'Intervalle d’auto-fetch en secondes (0 pour désactiver).',
  'settings.field.4d.git.confirmDiscard': 'Confirmer l’abandon',
  'settings.field.4d.git.confirmDiscard.description':
    'Confirmer avant d’abandonner les modifications locales.',
  'settings.field.4d.git.confirmForcePush': 'Confirmer le force push',
  'settings.field.4d.git.confirmForcePush.description': 'Confirmer avant un push force-with-lease.',
  'settings.field.4d.git.outputVerbosity': 'Verbosité de sortie',
  'settings.field.4d.git.outputVerbosity.description':
    'Volume d’activité Git CLI écrit dans le panneau Sortie',
  'settings.field.4d.structure.showFieldTypes': 'Afficher les types de champs',
  'settings.field.4d.structure.showFieldTypes.description':
    'Afficher les types de champs dans l’éditeur de structure',
  'settings.field.4d.ai.enabled': 'Activé',
  'settings.field.4d.ai.enabled.description': 'Activer la barre latérale de l’assistant IA',
  'settings.field.4d.ai.includeCatalogContext': 'Inclure le contexte du catalogue',
  'settings.field.4d.ai.includeCatalogContext.description':
    'Inclure un résumé du catalogue dans les invites IA par défaut',
  'output.title': 'Sortie',
  'output.clear': 'Effacer la sortie',
  'output.channelPlaceholder': 'Canal de sortie',
  'output.channelsSelected': '{count} canaux',
  'output.settingsTitle': 'Sortie',
  'output.settingsDescription':
    'Choisissez la quantité de trafic de chaque extension dans le panneau Sortie.',
  'output.settingsEmpty': 'Aucune extension n’expose de réglage de verbosité de sortie.',
  'output.matrixLine': 'Canaux',
  'output.collapseAll': 'Tout réduire',
  'output.verbosity.off': 'Désactivé',
  'output.verbosity.info': 'Info',
  'output.verbosity.verbose': 'Verbeux',
  'output.verbosity.trace': 'Trace',
  'output.verbosity.off.description': 'Aucune sortie',
  'output.verbosity.info.description': 'Événements de haut niveau et erreurs',
  'output.verbosity.verbose.description': 'Chaque commande / message avec détails développables',
  'output.verbosity.trace.description': 'Trafic complet, y compris les charges utiles brutes',
  'output.channel.lsp': 'Serveur de langage 4D',
  'tool4d.sessionsTitle': 'tool4d',
  'tool4d.sessionsDescription':
    'Un processus tool4d est réutilisé par projet. Arrêtez les instances orphelines après un rechargement ou si la mémoire augmente.',
  'tool4d.sessionsPanel': 'Sessions',
  'tool4d.sessionsUnavailable': 'La gestion des sessions tool4d nécessite l’application desktop.',
  'tool4d.sessionsRefresh': 'Actualiser',
  'tool4d.sessionsStart': 'Démarrer',
  'tool4d.sessionsStartHint': 'Ouvrez un projet pour démarrer tool4d.',
  'tool4d.sessionsStopAll': 'Tout arrêter',
  'tool4d.sessionsStop': 'Arrêter',
  'tool4d.sessionsEmpty': 'Aucun processus tool4d n’est en cours.',
  'tool4d.sessionsCurrent': 'Projet actuel',
  'tool4d.sessionsRunning': 'En cours',
  'tool4d.sessionsDead': 'Arrêté',
  'tool4d.sessionsPort': 'Port {port}',
}
