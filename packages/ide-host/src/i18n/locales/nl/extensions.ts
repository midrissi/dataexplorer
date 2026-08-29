/** Extension Manager. */
export const extensions: Record<string, string> = {
  'extensions.chip.sidebar': '{count} zijbalk',
  'extensions.chip.panel': '{count} paneel',
  'extensions.chip.editors': '{count} editor',
  'extensions.chip.commands': '{count} opdrachten',
  'extensions.chip.languages': '{count} talen',
  'extensions.chip.lsp': '{count} LSP',
  'extensions.chip.settings': '{count} instellingen',
  'extensions.desktopOnly': 'Alleen desktop',
  'extensions.browserOnly': 'Alleen browser',
  'extensions.unsupportedHost': 'Hier niet beschikbaar',
  'extensions.unsupportedHostHint':
    'Deze extensie ondersteunt de huidige IDE-omgeving niet en kan niet worden ingeschakeld.',
  'extensions.environments': 'Omgevingen',
  'extensions.dependsOn': 'Hangt af van',
  'extensions.dependencyCycle':
    'Extensie “{id}” zit in een afhankelijkheidslus en is niet geactiveerd.',
  'extensions.dependencyBlocked':
    'Extensie “{id}” is niet geactiveerd omdat een vereiste afhankelijkheid ontbreekt of is uitgeschakeld.',
  'extensions.disableDependentsTitle': 'Afhankelijke extensies uitschakelen?',
  'extensions.disableDependentsDescription':
    '“{name}” uitschakelen schakelt ook uit: {dependents}. Herlaad de IDE om toe te passen.',
}
