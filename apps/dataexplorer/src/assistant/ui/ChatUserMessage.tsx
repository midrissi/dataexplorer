import type { AssistantMessage } from '@4djs/assistant/core'

export function ChatUserMessage({ message }: { message: AssistantMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[min(85%,24rem)] rounded-2xl bg-primary px-3.5 py-2 text-[13px] text-primary-foreground leading-relaxed shadow-xs">
        <p className="whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  )
}
