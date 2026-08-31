import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { COMMON_FILE_ICONS } from './common-file-icons'
import { FOURD_PROJECT_FILE_ICONS } from './fourd-file-icons'
import { MEDIA_FILE_ICONS } from './media-file-icons'
import { iconsMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const contributes: ExtensionManifest = {
  id: '4d.icons',
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'image',
  ...docs,
  messages: iconsMessages,
  contributes: {
    fileIcons: [...MEDIA_FILE_ICONS, ...COMMON_FILE_ICONS, ...FOURD_PROJECT_FILE_ICONS],
  },
}
