import { useEffect, useState } from 'react'
import {
  getRecentProjects,
  RECENT_PROJECTS_CHANGED_EVENT,
  type RecentProjectEntry,
} from '../lib/ide-storage'

export function useRecentProjects(): RecentProjectEntry[] {
  const [recents, setRecents] = useState(getRecentProjects)

  useEffect(() => {
    const refresh = () => setRecents(getRecentProjects())
    window.addEventListener(RECENT_PROJECTS_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(RECENT_PROJECTS_CHANGED_EVENT, refresh)
  }, [])

  return recents
}
