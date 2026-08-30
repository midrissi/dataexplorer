import { defineExtensionMessages } from '@4d/ide-extension-api'
import { catalogMessages } from '../catalog/messages'
import { commonMessages } from '../common/messages'
import { httpHandlersMessages } from '../http-handlers/messages'
import { rolesMessages } from '../roles/messages'
import { metaMessages } from './meta'

function mergeLocale(
  ...bags: Array<Record<string, string> | Partial<Record<string, string>>>
): Record<string, string> {
  return Object.assign({}, ...bags)
}

export const coreMessages = defineExtensionMessages(
  mergeLocale(
    metaMessages.en,
    commonMessages.en,
    catalogMessages.en,
    rolesMessages.en,
    httpHandlersMessages.en
  ),
  {
    fr: mergeLocale(
      metaMessages.fr,
      commonMessages.fr,
      catalogMessages.fr,
      rolesMessages.fr,
      httpHandlersMessages.fr
    ),
    nl: mergeLocale(
      metaMessages.nl,
      commonMessages.nl,
      catalogMessages.nl,
      rolesMessages.nl,
      httpHandlersMessages.nl
    ),
    de: mergeLocale(
      metaMessages.de,
      commonMessages.de,
      catalogMessages.de,
      rolesMessages.de,
      httpHandlersMessages.de
    ),
    es: mergeLocale(
      metaMessages.es,
      commonMessages.es,
      catalogMessages.es,
      rolesMessages.es,
      httpHandlersMessages.es
    ),
    it: mergeLocale(
      metaMessages.it,
      commonMessages.it,
      catalogMessages.it,
      rolesMessages.it,
      httpHandlersMessages.it
    ),
  }
)
