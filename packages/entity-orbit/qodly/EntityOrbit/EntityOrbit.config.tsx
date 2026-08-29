import { EComponentKind, type T4DComponentConfig } from '@ws-ui/webform-editor'
import { Settings } from '@ws-ui/webform-editor'
import EntityOrbitIcon from './EntityOrbit.icon'
import EntityOrbitSettings, { BasicSettings } from './EntityOrbit.settings'

export type IEntityOrbitProps = {
  datasource?: string
  labelAttribute?: string
  onclick?: (payload: {
    type: 'center' | 'relatedEntity' | 'relatedEntities' | 'emptyRelation'
    dataclassName?: string
    entityKey?: string
    relation?: string
    count?: number
  }) => void
}

export default {
  craft: {
    displayName: 'EntityOrbit',
    kind: EComponentKind.BASIC,
    props: { name: '', classNames: [], events: [] },
    related: { settings: Settings(EntityOrbitSettings, BasicSettings) },
    sanityCheck: { keys: [{ name: 'datasource', require: true, isDatasource: true }] },
    requiredFields: { keys: ['datasource'], all: false },
  },
  info: {
    displayName: 'EntityOrbit',
    exposed: true,
    icon: EntityOrbitIcon,
    events: [
      { label: 'On Click', value: 'onclick' },
      { label: 'On Node Click', value: 'onnodeclick' },
    ],
    datasources: { accept: ['entity', 'object'] },
  },
  defaultProps: {
    style: { height: '420px', width: '100%' },
    labelAttribute: '',
  },
} as T4DComponentConfig<IEntityOrbitProps>
