import { useToast } from '@4d/ui'
import { useCallback, useState } from 'react'
import { useTranslation } from '~/i18n'
import {
  getTrustedFolderFsAPI,
  type TrustedFolder,
  TrustedFolderError,
} from '~/lib/trusted-folders'
import { useTrustedFoldersStore } from '~/store/trusted-folders'

/** Native directory picker + alias dialog state for adding a trusted folder. */
export function usePickTrustedFolder() {
  const { t } = useTranslation()
  const toast = useToast()
  const addFolder = useTrustedFoldersStore((s) => s.addFolder)
  const [pendingPath, setPendingPath] = useState<string | null>(null)

  const pickFolder = useCallback(async () => {
    const fs = getTrustedFolderFsAPI()
    if (!fs) return
    try {
      const path = await fs.pickDirectory()
      if (!path) return
      setPendingPath(path)
    } catch (err) {
      const code = err instanceof TrustedFolderError ? err.code : null
      toast({
        title:
          code === 'outside-scope'
            ? t('trustedFolders.errorOutsideScope')
            : t('trustedFolders.errorPick'),
        variant: 'destructive',
      })
    }
  }, [t, toast])

  const confirmPending = useCallback(
    (alias: string): TrustedFolder | null => {
      if (!pendingPath) return null
      const folder = addFolder({ path: pendingPath, alias })
      setPendingPath(null)
      return folder
    },
    [addFolder, pendingPath]
  )

  return { pickFolder, pendingPath, setPendingPath, confirmPending }
}
