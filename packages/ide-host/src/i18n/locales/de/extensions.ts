/** Extension Manager. */
export const extensions: Record<string, string> = {
  'extensions.chip.sidebar': '{count} Seitenleiste',
  'extensions.chip.panel': '{count} Panel',
  'extensions.chip.editors': '{count} Editor',
  'extensions.chip.commands': '{count} Befehle',
  'extensions.chip.languages': '{count} Sprachen',
  'extensions.chip.lsp': '{count} LSP',
  'extensions.chip.settings': '{count} Einstellungen',
  'extensions.desktopOnly': 'Nur Desktop',
  'extensions.browserOnly': 'Nur Browser',
  'extensions.unsupportedHost': 'Hier nicht verfügbar',
  'extensions.unsupportedHostHint':
    'Diese Erweiterung unterstützt die aktuelle IDE-Umgebung nicht und kann nicht aktiviert werden.',
  'extensions.environments': 'Umgebungen',
  'extensions.dependsOn': 'Abhängig von',
  'extensions.dependencyCycle':
    'Erweiterung „{id}“ ist in einem Abhängigkeitszyklus und wurde nicht aktiviert.',
  'extensions.dependencyBlocked':
    'Erweiterung „{id}“ wurde nicht aktiviert, weil eine erforderliche Abhängigkeit fehlt oder deaktiviert ist.',
  'extensions.disableDependentsTitle': 'Abhängige Erweiterungen deaktivieren?',
  'extensions.disableDependentsDescription':
    'Das Deaktivieren von „{name}“ deaktiviert auch: {dependents}. IDE neu laden zum Anwenden.',
}
