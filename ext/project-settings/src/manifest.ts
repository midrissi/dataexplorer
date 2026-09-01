import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { projectSettingsMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.project-settings',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'sliders-horizontal',
  ...docs,
  messages: projectSettingsMessages,
  contributes: {
    ai: {
      packs: [{ id: '4d.project-settings', path: 'ai', priority: 50 }],
    },
    editors: [
      {
        id: '4d.project-settings',
        label: 'editors.settings',
        filenamePatterns: ['**/settings.4DSettings'],
        priority: 10,
        documentHistory: true,
      },
    ],
  },
}
