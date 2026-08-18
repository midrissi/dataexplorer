import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from 'react'
import { nextUniqueAlias, type TrustedFolder } from '~/lib/trusted-folders'

/**
 * Draft alias for the add-folder dialog.
 * Seed only when the dialog opens or the picked path changes — `folders` is a new
 * array every render (localStorage parse), so it must not be an effect dependency.
 */
export function useTrustedFolderAliasDraft(
  open: boolean,
  path: string,
  folders: readonly TrustedFolder[]
): [string, Dispatch<SetStateAction<string>>] {
  const [alias, setAlias] = useState('')
  const foldersRef = useRef(folders)
  foldersRef.current = folders

  useEffect(() => {
    if (!open) return
    setAlias(nextUniqueAlias(path, foldersRef.current))
  }, [open, path])

  return [alias, setAlias]
}
