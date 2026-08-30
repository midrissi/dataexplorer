import { defineExtensionMessages } from '@4d/ide-extension-api'
import { en } from './en'
import { es } from './es'
import { de, fr, it, nl } from './locales'

export const daylaneMessages = defineExtensionMessages(en, {
  fr,
  nl,
  de,
  es,
  it,
})
