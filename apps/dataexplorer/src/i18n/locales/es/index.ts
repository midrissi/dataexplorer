/**
 * Spanish labels. Spreads English and overrides translated keys.
 */

import { en } from '../en'

import { app } from './app'
import { assistant } from './assistant'
import { commands } from './commands'
import { desktop } from './desktop'
import { entity } from './entity'
import { entityOrbit } from './entityOrbit'
import { entityIo } from './entityIo'
import { environments } from './environments'
import { files } from './files'
import { flows } from './flows'
import { httpClient } from './httpClient'
import { methodExecutor } from './methodExecutor'
import { navigation } from './navigation'
import { query } from './query'
import { settings } from './settings'
import { sharing } from './sharing'
import { tools } from './tools'

export const es: typeof en = {
  ...en,
  ...app,
  ...desktop,
  ...tools,
  ...navigation,
  ...httpClient,
  ...methodExecutor,
  ...flows,
  ...environments,
  ...files,
  ...settings,
  ...commands,
  ...entity,
  entity: {
    ...entity.entity,
    ...entityIo,
  },
  ...query,
  ...assistant,
  ...sharing,
  ...entityOrbit,
}
