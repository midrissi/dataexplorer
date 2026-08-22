import { Markdown } from '@4d/ui'

export function ChatMarkdown({ content }: { content: string }) {
  if (!content.trim()) return null
  return <Markdown density="chat">{content}</Markdown>
}
