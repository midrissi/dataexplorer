import { defineExtensionMessages } from '@4d/ide-extension-api'
import { de } from './de'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { it } from './it'
import { nl } from './nl'

export const preferencesMessages = defineExtensionMessages(en, {
  fr,
  nl,
  de,
  es,
  it,
})
