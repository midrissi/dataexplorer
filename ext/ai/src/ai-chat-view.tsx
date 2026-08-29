import type { ViewPaneProps } from '@4d/ide-extension-api'
import { useExtensionTranslation } from '@4d/ide-host'
import { Button, Textarea } from '@4d/ui'
import { useState } from 'react'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export function AiChatView(_props: ViewPaneProps) {
  const t = useExtensionTranslation('4d.ai')
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const send = async () => {
    if (!input.trim() || busy) return
    setBusy(true)
    setError(null)
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.trim(),
    }
    setMessages((prev) => [...prev, userMessage])
    setInput('')

    try {
      const response = await requestAiChat([...messages, userMessage])
      setMessages((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'assistant', content: response },
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const applyLastPatch = () => {
    const last = [...messages].reverse().find((m) => m.role === 'assistant')
    if (!last) return
    void window.dispatchEvent(
      new CustomEvent('ide-command', { detail: { id: '4d.ai.applyPatch', args: [last.content] } })
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-border border-b px-3 py-2 font-medium text-muted-foreground text-xs uppercase tracking-wide">
        {t('ui.title')}
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-auto p-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`rounded-md px-2 py-1 text-xs ${
              msg.role === 'user' ? 'bg-primary/10' : 'bg-muted'
            }`}
          >
            {msg.content}
          </div>
        ))}
        {error ? (
          <div role="alert" className="text-destructive text-xs">
            {error}
          </div>
        ) : null}
      </div>
      <div className="space-y-2 border-border border-t p-3">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t('ui.placeholder')}
          rows={3}
        />
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={() => void send()} disabled={busy}>
            {t('ui.send')}
          </Button>
          <Button type="button" size="sm" variant="secondary" onClick={applyLastPatch}>
            {t('ui.applyLast')}
          </Button>
        </div>
      </div>
    </div>
  )
}

async function requestAiChat(messages: ChatMessage[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID()
    const handler = (event: Event) => {
      const detail = (event as CustomEvent).detail as {
        requestId: string
        ok: boolean
        response?: string
        error?: string
      }
      if (detail.requestId !== requestId) return
      window.removeEventListener('ide-ai-response', handler)
      if (detail.ok && detail.response) resolve(detail.response)
      else reject(new Error(detail.error ?? 'AI request failed'))
    }
    window.addEventListener('ide-ai-response', handler)
    window.dispatchEvent(new CustomEvent('ide-ai-request', { detail: { requestId, messages } }))
  })
}
