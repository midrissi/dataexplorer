/** Settings, Output panel, and tool4d sessions. */
export const settings: Record<string, string> = {
  'settings.browse': 'Examinar…',
  'settings.addItem': 'Añadir elemento',
  'settings.removeItem': 'Eliminar elemento',
  'settings.fileAssociation.path': 'Ruta',
  'settings.fileAssociation.language': 'Lenguaje',
  'settings.invalidTool4dPath': 'La ruta no existe o no es un binario tool4d válido',
  'settings.validTool4dPath': 'Binario tool4d válido',
  'settings.validatingPath': 'Comprobando ruta…',
  'settings.options': 'Opciones',
  'settings.empty': 'No hay opciones configurables para esta sección.',
  'settings.navTitle': 'Ajustes',
  'settings.selectSection': 'Seleccione una sección de ajustes.',
  'settings.section.4d.preferences.general': 'General',
  'settings.section.4d.preferences.general.description':
    'Comportamiento del editor y asociaciones de archivos',
  'settings.section.4d.preferences.output': 'Salida',
  'settings.section.4d.preferences.output.description':
    'Verbosidad de los registros de extensiones',
  'settings.section.4d.explorer': 'Explorador',
  'settings.section.4d.explorer.description': 'Explorador de proyecto',
  'settings.section.4d.lsp.tool4d': 'tool4d',
  'settings.section.4d.lsp.tool4d.description':
    'Ruta del binario y procesos del servidor de lenguaje',
  'settings.section.4d.method': 'Editor de métodos',
  'settings.section.4d.method.description': 'Editor de métodos 4D',
  'settings.section.4d.git': 'Git',
  'settings.section.4d.git.description': 'Git',
  'settings.section.4d.structure': 'Estructura',
  'settings.section.4d.structure.description': 'Editor de estructura',
  'settings.section.4d.ai': 'Asistente de IA',
  'settings.section.4d.ai.description': 'Asistente de IA',
  'settings.field.4d.lsp.tool4dPath': 'Ruta de tool4d',
  'settings.field.4d.lsp.tool4dPath.description':
    'Ruta personalizada a tool4d o tool4d.app (dejar vacío para el descubrimiento automático)',
  'settings.field.4d.lsp.autoStartLsp': 'Iniciar LSP automáticamente',
  'settings.field.4d.lsp.autoStartLsp.description':
    'Iniciar el servidor de lenguaje al abrir un proyecto',
  'settings.field.4d.lsp.outputVerbosity': 'Verbosidad de salida',
  'settings.field.4d.lsp.outputVerbosity.description':
    'Cuánto tráfico LSP se escribe en el panel de Salida',
  'settings.field.4d.preferences.confirmCloseDirtyTab': 'Confirmar cierre de pestaña modificada',
  'settings.field.4d.preferences.confirmCloseDirtyTab.description':
    'Pedir confirmación antes de cerrar pestañas con cambios sin guardar',
  'settings.field.4d.preferences.enablePreview': 'Editores de vista previa',
  'settings.field.4d.preferences.enablePreview.description':
    'Abrir archivos desde el explorador en vista previa (clic); doble clic para conservar la pestaña',
  'settings.field.4d.preferences.reopenLastProject': 'Reabrir el último proyecto',
  'settings.field.4d.preferences.reopenLastProject.description':
    'Reabrir el último proyecto al iniciar el IDE',
  'settings.field.4d.preferences.closeTabWhenFileRemoved': 'Cerrar pestaña al eliminar el archivo',
  'settings.field.4d.preferences.closeTabWhenFileRemoved.description':
    'Cerrar la pestaña del editor cuando se elimina un archivo en disco, en lugar de mantenerla abierta como modificada',
  'settings.field.4d.preferences.fileAssociations': 'Asociaciones de archivos',
  'settings.field.4d.preferences.fileAssociations.description':
    'Asociar patrones glob a modos de lenguaje',
  'settings.field.4d.explorer.excludeGlobs': 'Globs excluidos',
  'settings.field.4d.explorer.excludeGlobs.description':
    'Patrones glob de archivos y carpetas ocultos en el árbol (un patrón por línea).',
  'settings.field.4d.explorer.autoReveal': 'Revelar automáticamente',
  'settings.field.4d.explorer.autoReveal.description':
    'Revelar el archivo activo en el árbol del proyecto',
  'settings.field.4d.explorer.sortFoldersFirst': 'Carpetas primero',
  'settings.field.4d.explorer.sortFoldersFirst.description':
    'Ordenar carpetas antes que archivos en el árbol',
  'settings.field.4d.explorer.indentGuides': 'Guías de sangría',
  'settings.field.4d.explorer.indentGuides.description':
    'Mostrar guías de sangría verticales en el árbol del proyecto',
  'settings.field.4d.explorer.indentSize': 'Tamaño de sangría',
  'settings.field.4d.explorer.indentSize.description':
    'Espaciado horizontal entre niveles anidados en el árbol del proyecto',
  'settings.field.4d.method.formatOnSave': 'Formatear al guardar',
  'settings.field.4d.method.formatOnSave.description':
    'Formatear automáticamente los archivos .4dm al guardar',
  'settings.field.4d.method.minimap': 'Minimapa',
  'settings.field.4d.method.minimap.description': 'Mostrar el minimapa del editor',
  'settings.field.4d.method.wordWrap': 'Ajuste de línea',
  'settings.field.4d.method.wordWrap.description': 'Ajustar líneas largas en el editor de métodos',
  'settings.field.4d.git.path': 'Ruta',
  'settings.field.4d.git.path.description': 'Ruta al ejecutable git (el nombre base debe ser git).',
  'settings.field.4d.git.autofetchSeconds': 'Intervalo de auto-fetch (s)',
  'settings.field.4d.git.autofetchSeconds.description':
    'Intervalo de auto-fetch en segundos (0 lo desactiva).',
  'settings.field.4d.git.confirmDiscard': 'Confirmar descarte',
  'settings.field.4d.git.confirmDiscard.description':
    'Confirmar antes de descartar los cambios locales.',
  'settings.field.4d.git.confirmForcePush': 'Confirmar force push',
  'settings.field.4d.git.confirmForcePush.description':
    'Confirmar antes de un push force-with-lease.',
  'settings.field.4d.git.outputVerbosity': 'Verbosidad de salida',
  'settings.field.4d.git.outputVerbosity.description':
    'Cuánta actividad de Git CLI se escribe en el panel de Salida',
  'settings.field.4d.structure.showFieldTypes': 'Mostrar tipos de campo',
  'settings.field.4d.structure.showFieldTypes.description':
    'Mostrar tipos de campo en el editor de estructura',
  'settings.field.4d.ai.enabled': 'Activado',
  'settings.field.4d.ai.enabled.description': 'Activar la barra lateral del asistente de IA',
  'settings.field.4d.ai.includeCatalogContext': 'Incluir contexto del catálogo',
  'settings.field.4d.ai.includeCatalogContext.description':
    'Incluir un resumen del catálogo en las indicaciones de IA de forma predeterminada',
  'output.title': 'Salida',
  'output.clear': 'Borrar salida',
  'output.channelPlaceholder': 'Canal de salida',
  'output.channelsSelected': '{count} canales',
  'output.emptyTitle': 'Sin salida aún',
  'output.empty':
    'Los registros de extensiones aparecerán aquí cuando escriban en un canal de salida.',
  'output.settingsTitle': 'Salida',
  'output.settingsDescription': 'Elija cuánto escribe cada extensión en el panel de Salida.',
  'output.settingsEmpty': 'Ninguna extensión expone ajustes de verbosidad de salida.',
  'output.matrixLine': 'Canales',
  'output.matrixVerbosity': 'Verbosidad',
  'output.payload': 'Carga del mensaje',
  'output.payloadTooLarge':
    'Carga demasiado grande para expandir. Cambie a verbosidad Info o inspeccione un mensaje más pequeño.',
  'output.collapseAll': 'Contraer todo',
  'output.verbosity.off': 'Desactivado',
  'output.verbosity.info': 'Info',
  'output.verbosity.verbose': 'Detallado',
  'output.verbosity.trace': 'Traza',
  'output.verbosity.off.description': 'Sin salida',
  'output.verbosity.info.description': 'Eventos de alto nivel y errores',
  'output.verbosity.verbose.description': 'Cada comando / mensaje con detalles expandibles',
  'output.verbosity.trace.description': 'Tráfico completo, incluidas las cargas útiles',
  'output.channel.lsp': 'Servidor de lenguaje 4D',
  'tool4d.sessionsTitle': 'tool4d',
  'tool4d.sessionsDescription':
    'Se reutiliza un proceso tool4d por proyecto. Detenga las instancias huérfanas tras recargar o si crece el uso de memoria.',
  'tool4d.sessionsPanel': 'Sesiones',
  'tool4d.sessionsUnavailable':
    'La gestión de sesiones tool4d requiere la aplicación de escritorio.',
  'tool4d.sessionsRefresh': 'Actualizar',
  'tool4d.sessionsStart': 'Iniciar',
  'tool4d.sessionsStartHint': 'Abra un proyecto para iniciar tool4d.',
  'tool4d.sessionsStopAll': 'Detener todo',
  'tool4d.sessionsStop': 'Detener',
  'tool4d.sessionsEmpty': 'No hay procesos tool4d en ejecución.',
  'tool4d.sessionsCurrent': 'Proyecto actual',
  'tool4d.sessionsRunning': 'En ejecución',
  'tool4d.sessionsDead': 'Detenido',
  'tool4d.sessionsPort': 'Puerto {port}',
}
