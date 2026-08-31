import { useExtensionTranslation } from '@4d/ide-host'
import { EXT_ID } from './manifest'

export function useClineT() {
  return useExtensionTranslation(EXT_ID)
}
