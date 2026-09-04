import { BASIC_SETTINGS, DEFAULT_SETTINGS, ESetting, load } from '@ws-ui/webform-editor'
import type { TSetting } from '@ws-ui/webform-editor'

const commonSettings: TSetting[] = [
  {
    key: 'datasource',
    label: 'Data Source',
    type: ESetting.DS_AUTO_SUGGEST,
  },
  {
    key: 'labelAttribute',
    label: 'Label attribute',
    type: ESetting.TEXT_FIELD,
    defaultValue: '',
  },
]

const Settings: TSetting[] = [
  {
    key: 'properties',
    label: 'Properties',
    type: ESetting.GROUP,
    components: commonSettings,
  },
  ...load(DEFAULT_SETTINGS).filter('style.overflow', 'display'),
]

export const BasicSettings = [...commonSettings, ...load(BASIC_SETTINGS).filter('style.overflow')]

export default Settings
