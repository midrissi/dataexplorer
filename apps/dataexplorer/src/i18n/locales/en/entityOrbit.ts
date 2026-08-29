/** English labels: record relationship orbit. */

export const entityOrbit = {
  entityOrbit: {
    emptyTitle: 'Select a record',
    emptyDescription:
      'Open a dataclass, pick a record, then open Entity orbit to see everything hanging off it.',
    useSelected: 'Use selected record',
    loading: 'Loading relationships…',
    loadError: 'Could not load relationships',
    retry: 'Retry',
    reload: 'Reload',
    centerKey: '{dataclass} · {key}',
    centerAria: '{label} — {dataclass} {key}',
    relatedEntityAria: '{relation}: entity {dataclass} {status}',
    relatedEntitiesAria: '{relation}: selection {dataclass} · {count}',
    noRelationsTitle: 'No related records',
    noRelationsDescription: 'This record has no related records hanging off it.',
    kindEntity: 'Entity',
    kindSelection: 'Selection',
    emptyEntity: 'Empty',
    kindEntityHint:
      'Many-to-one relation. Shows Empty when nothing is linked, or the related record key. Click a linked record to open its details.',
    kindSelectionHint:
      'One-to-many relation. Shows the related count. Click when the count is greater than 0 to open the entity set.',
    filters: 'Relation types',
    filterEntityHint: 'Show or hide many-to-one relations',
    filterSelectionHint: 'Show or hide one-to-many relations',
    entityCount: 'Many to one · {count}',
    selectionCount: 'One to many · {count}',
  },
}
