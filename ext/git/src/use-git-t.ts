import { useExtensionTranslation } from '@4d/ide-host'
import { EXT_ID } from './manifest'

export function useGitT() {
  return useExtensionTranslation(EXT_ID)
}
