import type { ChatSession } from './chat-session-store'

export type GroupedChatSessions = {
  favorites: ChatSession[]
  recent: ChatSession[]
}

function byUpdatedDesc(a: ChatSession, b: ChatSession): number {
  return b.updatedAt - a.updatedAt
}

export function filterChatSessions(sessions: ChatSession[], query: string): ChatSession[] {
  const q = query.trim().toLowerCase()
  if (!q) return sessions
  return sessions.filter((session) => session.title.toLowerCase().includes(q))
}

/** Favorites pinned on top (recency within each group); HTTP-client style. */
export function groupChatSessions(sessions: ChatSession[]): GroupedChatSessions {
  const favorites: ChatSession[] = []
  const recent: ChatSession[] = []
  for (const session of sessions) {
    if (session.favorite) favorites.push(session)
    else recent.push(session)
  }
  favorites.sort(byUpdatedDesc)
  recent.sort(byUpdatedDesc)
  return { favorites, recent }
}
