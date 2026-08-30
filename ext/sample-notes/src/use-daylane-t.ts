import { useExtensionTranslation } from '@4d/ide-host'

export const DAYLANE_EXT_ID = 'user.sample-notes'

export type DaylaneT = (key: string, params?: Record<string, string>) => string

export function useDaylaneT(): DaylaneT {
  return useExtensionTranslation(DAYLANE_EXT_ID)
}
