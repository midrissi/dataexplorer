import type { ExtensionLocale } from '@4d/ide-extension-api'
import { de } from './de'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { it } from './it'
import { nl } from './nl'

export const httpHandlersMessages = {
  en,
  fr,
  nl,
  de,
  es,
  it,
} as const satisfies Record<
  ExtensionLocale,
  Record<string, string> | Partial<Record<string, string>>
>
