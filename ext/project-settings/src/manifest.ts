import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'
import { projectSettingsMessages } from './messages'

export const contributes: ExtensionManifest = {
  id: '4d.project-settings',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  icon: 'sliders-horizontal',
  readme,
  messages: projectSettingsMessages,
  contributes: {
    editors: [
      {
        id: '4d.project-settings',
        label: 'editors.settings',
        filenamePatterns: ['**/settings.4DSettings'],
        priority: 10,
      },
    ],
  },
}
