import type { ReactNode } from 'react'

export type HostSuggestedPrompt = {
  id: string
  label: string
  hint?: string
  prompt: string
}

export type AssistantChatPanelProps = {
  title: string
  subtitle?: string
  emptyTitle: string
  emptyDescription: string
  suggestedPrompts: HostSuggestedPrompt[]
  dynamicSuggestedPrompts?: boolean
  showUsage?: boolean
  showHeader?: boolean
  headerClassName?: string
  headerActions?: ReactNode
  onOpenLlmSettings: () => void
}
