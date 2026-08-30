export const es: Partial<Record<string, string>> = {
  'catalog.loading': 'Esperando al servidor de lenguaje / cargando catálogo…',
  'catalog.ready': 'Catálogo del proyecto cargado',
  'catalog.reload': 'Recargar catálogo',
  'catalog.error.noProject': 'No hay proyecto abierto: no se puede cargar el catálogo.',
  'catalog.error.lspUnavailable':
    'El servidor de lenguaje 4D no estuvo listo a tiempo. Compruebe su estado y recargue el catálogo.',
  'catalog.error.methodNotFound':
    'El servidor de lenguaje no admite database/catalog. Actualice tool4d / 4D, o introduzca recursos manualmente.',
  'catalog.error.requestFailed': 'No se pudo cargar el catálogo del proyecto.',
  'catalog.error.requestFailedDetail': 'No se pudo cargar el catálogo del proyecto: {detail}',
}
