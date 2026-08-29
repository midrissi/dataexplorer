import { useEffect, useState } from 'react'
import {
  type ExtensionCatalogEntry,
  getExtensionCatalog,
  subscribeExtensionCatalog,
} from '../services/extension-catalog'

export function useExtensionCatalog(): ExtensionCatalogEntry[] {
  const [entries, setEntries] = useState(getExtensionCatalog)
  useEffect(() => subscribeExtensionCatalog(() => setEntries(getExtensionCatalog())), [])
  return entries
}
