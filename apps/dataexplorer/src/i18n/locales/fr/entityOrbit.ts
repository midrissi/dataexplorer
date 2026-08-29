/** French labels: record relationship orbit. */

export const entityOrbit = {
  entityOrbit: {
    emptyTitle: 'Sélectionnez un enregistrement',
    emptyDescription:
      'Ouvrez une dataclass, choisissez un enregistrement, puis ouvrez l’orbite pour voir tout ce qui y est rattaché.',
    useSelected: 'Utiliser l’enregistrement sélectionné',
    loading: 'Chargement des relations…',
    loadError: 'Impossible de charger les relations',
    retry: 'Réessayer',
    reload: 'Recharger',
    centerKey: '{dataclass} · {key}',
    centerAria: '{label} — {dataclass} {key}',
    relatedEntityAria: '{relation} : entité {dataclass} {status}',
    relatedEntitiesAria: '{relation} : sélection {dataclass} · {count}',
    noRelationsTitle: 'Aucun enregistrement lié',
    noRelationsDescription: 'Cet enregistrement n’a aucun enregistrement lié.',
    kindEntity: 'Entité',
    kindSelection: 'Sélection',
    emptyEntity: 'Vide',
    kindEntityHint:
      'Relation plusieurs à un. Affiche Vide quand rien n’est lié, ou la clé de l’enregistrement lié. Cliquez un enregistrement lié pour ouvrir son détail.',
    kindSelectionHint:
      'Relation un à plusieurs. Affiche le nombre d’enregistrements. Cliquez si le compte est supérieur à 0 pour ouvrir l’entity set.',
    filters: 'Types de relation',
    filterEntityHint: 'Afficher ou masquer les relations plusieurs à un',
    filterSelectionHint: 'Afficher ou masquer les relations un à plusieurs',
    entityCount: 'Plusieurs à un · {count}',
    selectionCount: 'Un à plusieurs · {count}',
  },
}
