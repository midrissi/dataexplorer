/** Spanish labels: record relationship orbit. */

export const entityOrbit = {
  entityOrbit: {
    emptyTitle: 'Seleccione un registro',
    emptyDescription:
      'Abra una dataclass, elija un registro y abra Órbita de entidad para ver todo lo que cuelga de él.',
    useSelected: 'Usar el registro seleccionado',
    loading: 'Cargando relaciones…',
    loadError: 'No se pudieron cargar las relaciones',
    retry: 'Reintentar',
    reload: 'Recargar',
    centerKey: '{dataclass} · {key}',
    centerAria: '{label} — {dataclass} {key}',
    relatedEntityAria: '{relation}: entidad {dataclass} {status}',
    relatedEntitiesAria: '{relation}: selección {dataclass} · {count}',
    noRelationsTitle: 'Sin registros relacionados',
    noRelationsDescription: 'Este registro no tiene registros relacionados.',
    kindEntity: 'Entidad',
    kindSelection: 'Selección',
    emptyEntity: 'Vacío',
    kindEntityHint:
      'Relación muchos a uno. Muestra Vacío cuando no hay nada vinculado, o la clave del registro relacionado. Clic en un registro vinculado para abrir su detalle.',
    kindSelectionHint:
      'Relación uno a muchos. Muestra el recuento. Clic cuando el recuento es mayor que 0 para abrir el entity set.',
    filters: 'Tipos de relación',
    filterEntityHint: 'Mostrar u ocultar las relaciones muchos a uno',
    filterSelectionHint: 'Mostrar u ocultar las relaciones uno a muchos',
    entityCount: 'Muchos a uno · {count}',
    selectionCount: 'Uno a muchos · {count}',
  },
}
