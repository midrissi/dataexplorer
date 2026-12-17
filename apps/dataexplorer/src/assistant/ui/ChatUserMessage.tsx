import type { AssistantMessage } from '@4djs/assistant/core'

export function ChatUserMessage({ message }: { message: AssistantMessage }) {
  return (
    <div className="flex justify-end">
      <div className="bg-primary text-primary-foreground max-w-[min(85%,24rem)] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed shadow-xs">
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  )
}
