import { defineExtensionReadme, type ExtensionManifest } from '@4d/ide-extension-api'
import readmeDe from '../README.de.md?raw'
import readmeEs from '../README.es.md?raw'
import readmeFr from '../README.fr.md?raw'
import readmeIt from '../README.it.md?raw'
import readme from '../README.md?raw'
import readmeNl from '../README.nl.md?raw'
import { coreMessages } from './messages'

const docs = defineExtensionReadme(readme, {
  de: readmeDe,
  es: readmeEs,
  fr: readmeFr,
  it: readmeIt,
  nl: readmeNl,
})

export const EXT_ID = '4d.core'
export const ROLES_EDITOR_ID = '4d.core.roles'
export const HTTP_HANDLERS_EDITOR_ID = '4d.core.http-handlers'

export const contributes: ExtensionManifest = {
  id: EXT_ID,
  displayName: 'meta.displayName',
  description: 'meta.description',
  version: '0.1.0',
  publisher: '4D',
  environments: ['browser', 'desktop'],
  icon: 'shield',
  extensionDependencies: ['4d.lsp'],
  ...docs,
  messages: coreMessages,
  contributes: {
    ai: {
      packs: [{ id: '4d.core', path: 'ai', priority: 80 }],
    },
    validation: [
      {
        id: 'roles-json',
        pattern: '**/roles.json',
        strategy: 'schema',
        schema: 'ai/schemas/roles.schema.json',
        hint: 'ORDA roles document — object with privilege/role objects, not string arrays.',
      },
      {
        id: 'http-handlers-json',
        pattern: '**/HTTPHandlers.json',
        strategy: 'schema',
        schema: 'ai/schemas/http-handlers.schema.json',
        hint: 'HTTP handlers file — top-level JSON array of handler objects.',
      },
    ],
    editors: [
      {
        id: ROLES_EDITOR_ID,
        label: 'editors.roles',
        filenamePatterns: ['**/roles.json'],
        priority: 15,
        documentHistory: true,
      },
      {
        id: HTTP_HANDLERS_EDITOR_ID,
        label: 'editors.httpHandlers',
        filenamePatterns: ['**/HTTPHandlers.json'],
        priority: 15,
        documentHistory: true,
      },
    ],
    commands: [
      {
        id: '4d.core.openRoles',
        title: 'commands.openRoles',
        category: 'commands.category',
      },
      {
        id: '4d.core.openHttpHandlers',
        title: 'commands.openHttpHandlers',
        category: 'commands.category',
      },
      {
        id: '4d.core.reloadCatalog',
        title: 'commands.reloadCatalog',
        category: 'commands.category',
      },
    ],
  },
}
