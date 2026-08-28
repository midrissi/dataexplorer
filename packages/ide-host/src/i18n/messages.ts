export type IdeLocale = 'en' | 'fr' | 'nl' | 'de' | 'es' | 'it'

export const IDE_LOCALES: IdeLocale[] = ['en', 'fr', 'nl', 'de', 'es', 'it']

type Messages = Record<string, string>

const en: Messages = {
  'app.title': '4D IDE',
  'app.openProject': 'Open Project',
  'app.noProject': 'Open a 4D project to get started',
  'app.recentProjects': 'Recent Projects',
  'app.removeRecentProject': 'Remove from recent projects',
  'workbench.explorer': 'Explorer',
  'workbench.problems': 'Problems',
  'workbench.debug': 'Debug',
  'workbench.ai': 'AI',
  'workbench.save': 'Save',
  'workbench.saveAll': 'Save All',
  'workbench.commandPalette': 'Command Palette',
  'workbench.searchPlaceholder': 'Search commands…',
  'workbench.closeTab': 'Close Tab',
  'workbench.closeOtherTabs': 'Close Other Tabs',
  'workbench.closeTabsToLeft': 'Close Tabs to the Left',
  'workbench.closeAllTabs': 'Close All Tabs',
  'workbench.closeTabsToRight': 'Close Tabs to the Right',
  'workbench.pinTab': 'Pin Tab',
  'workbench.unpinTab': 'Unpin Tab',
  'workbench.pinAllTabs': 'Pin All Tabs',
  'workbench.unpinAllTabs': 'Unpin All Tabs',
  'workbench.pinned': '(pinned)',
  'workbench.modified': 'Modified',
  'workbench.reopenWith': 'Reopen Editor With…',
  'workbench.changeLanguage': 'Change Language Mode…',
  'workbench.autoDetectLanguage': 'Auto Detect',
  'workbench.configureFileAssociation': 'Configure File Association for ‘{pattern}’…',
  'workbench.automaticEditor': 'Automatic',
  'workbench.revealInExplorer': 'Reveal in Explorer',
  'workbench.togglePanel': 'Toggle Panel',
  'workbench.toggleTheme': 'Toggle Light/Dark Mode',
  'workbench.reload': 'Reload IDE',
  'appearance.language': 'Language',
  'appearance.colorTheme': 'Color theme',
  'appearance.lightMode': 'Light mode',
  'appearance.darkMode': 'Dark mode',
  'commands.workbench': 'Workbench',
  'commands.recentProjects': 'Recent Projects',
  'commands.explorer': 'Explorer',
  'commands.editor': 'Editor',
  'status.ready': 'Ready',
  'status.lsp': 'LSP',
  'status.noTool4d': 'tool4d not found',
  'settings.browse': 'Browse…',
  'settings.invalidTool4dPath': 'Path does not exist or is not a valid tool4d binary',
  'settings.validTool4dPath': 'Valid tool4d binary',
  'settings.validatingPath': 'Checking path…',
  'output.title': 'Output',
  'output.clear': 'Clear output',
  'output.channelPlaceholder': 'Output channel',
  'output.emptyTitle': 'No output yet',
  'output.empty': 'Extension logs will appear here when extensions write to an output channel.',
  'output.settingsTitle': 'Output',
  'output.settingsDescription':
    'Control how much detail each extension writes to the Output panel.',
  'output.settingsEmpty': 'No extensions expose output verbosity settings.',
  'output.payload': 'Message payload',
  'output.payloadTooLarge':
    'Payload too large to expand. Switch to Info verbosity or inspect a smaller message.',
  'output.collapseAll': 'Collapse all',
  'tool4d.sessionsTitle': 'tool4d',
  'tool4d.sessionsDescription':
    'One tool4d process is reused per project. Stop stray instances after reload or if memory usage grows.',
  'tool4d.sessionsUnavailable': 'tool4d session management requires the desktop app.',
  'tool4d.sessionsRefresh': 'Refresh',
  'tool4d.sessionsStopAll': 'Stop all',
  'tool4d.sessionsStop': 'Stop',
  'tool4d.sessionsEmpty': 'No tool4d processes are running.',
  'tool4d.sessionsCurrent': 'Current project',
  'tool4d.sessionsRunning': 'Running',
  'tool4d.sessionsDead': 'Not running',
  'tool4d.sessionsPort': 'Port {port}',
  'status.version': '4D IDE',
}

const fr: Messages = {
  ...en,
  'app.openProject': 'Ouvrir un projet',
  'app.noProject': 'Ouvrez un projet 4D pour commencer',
  'workbench.explorer': 'Explorateur',
  'workbench.problems': 'Problèmes',
  'workbench.debug': 'Débogage',
  'workbench.save': 'Enregistrer',
  'workbench.saveAll': 'Tout enregistrer',
  'workbench.reload': 'Recharger l’IDE',
  'workbench.closeTabsToLeft': 'Fermer les onglets à gauche',
  'workbench.pinTab': 'Épingler l’onglet',
  'workbench.unpinTab': 'Désépingler l’onglet',
  'workbench.pinAllTabs': 'Épingler tous les onglets',
  'workbench.unpinAllTabs': 'Désépingler tous les onglets',
  'workbench.revealInExplorer': 'Afficher dans l’explorateur',
  'workbench.autoDetectLanguage': 'Détection automatique',
  'workbench.configureFileAssociation': 'Configurer l’association de fichiers pour « {pattern} »…',
}

const nl: Messages = {
  ...en,
  'app.openProject': 'Project openen',
  'app.noProject': 'Open een 4D-project om te beginnen',
  'workbench.explorer': 'Verkenner',
}

const de: Messages = {
  ...en,
  'app.openProject': 'Projekt öffnen',
  'app.noProject': 'Öffnen Sie ein 4D-Projekt',
  'workbench.explorer': 'Explorer',
}

const es: Messages = {
  ...en,
  'app.openProject': 'Abrir proyecto',
  'app.noProject': 'Abra un proyecto 4D para empezar',
  'workbench.explorer': 'Explorador',
}

const it: Messages = {
  ...en,
  'app.openProject': 'Apri progetto',
  'app.noProject': 'Apri un progetto 4D per iniziare',
  'workbench.explorer': 'Explorer',
}

const catalogs: Record<IdeLocale, Messages> = { en, fr, nl, de, es, it }

let currentLocale: IdeLocale = 'en'

export function setIdeLocale(locale: IdeLocale): void {
  currentLocale = locale
}

export function getIdeLocale(): IdeLocale {
  return currentLocale
}

export function t(key: string, params?: Record<string, string>): string {
  const message = catalogs[currentLocale][key] ?? catalogs.en[key] ?? key
  if (!params) return message
  return Object.entries(params).reduce(
    (acc, [name, value]) => acc.replace(`{${name}}`, value),
    message
  )
}
