/** Extension Manager. */
export const extensions: Record<string, string> = {
  'extensions.chip.sidebar': '{count} barra lateral',
  'extensions.chip.panel': '{count} panel',
  'extensions.chip.editors': '{count} editor',
  'extensions.chip.commands': '{count} comandos',
  'extensions.chip.languages': '{count} lenguajes',
  'extensions.chip.lsp': '{count} LSP',
  'extensions.chip.settings': '{count} ajustes',
  'extensions.desktopOnly': 'Solo escritorio',
  'extensions.browserOnly': 'Solo navegador',
  'extensions.unsupportedHost': 'No disponible aquí',
  'extensions.unsupportedHostHint':
    'Esta extensión no admite el entorno IDE actual y no se puede activar.',
  'extensions.environments': 'Entornos',
  'extensions.dependsOn': 'Depende de',
  'extensions.dependencyCycle':
    'La extensión “{id}” está en un ciclo de dependencias y no se activó.',
  'extensions.dependencyBlocked':
    'La extensión “{id}” no se activó porque falta o está deshabilitada una dependencia requerida.',
  'extensions.disableDependentsTitle': '¿Deshabilitar extensiones dependientes?',
  'extensions.disableDependentsDescription':
    'Deshabilitar “{name}” también deshabilitará: {dependents}. Recargue el IDE para aplicar.',
}
