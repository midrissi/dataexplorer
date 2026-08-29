import type { ExtensionManifest } from '@4d/ide-extension-api'
import readme from '../README.md?raw'

export const contributes: ExtensionManifest = {
  id: '4d.project-settings',
  displayName: 'Project Settings',
  description: 'Editor for settings.4DSettings project preference files.',
  version: '0.1.0',
  publisher: '4D',
  icon: 'sliders-horizontal',
  readme,
  contributes: {
    editors: [
      {
        id: '4d.project-settings',
        label: '4D Settings',
        filenamePatterns: ['**/settings.4DSettings'],
        priority: 10,
      },
    ],
  },
}
