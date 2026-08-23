import { Button, cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { Database, Filter, Search, Sparkles } from 'lucide-react'
import { EmptyPanel } from '~/components/EmptyPanel'
import type { HostSuggestedPrompt } from './types'

const PROMPT_ICONS: Record<string, LucideIcon> = {
  catalog: Database,
  query: Filter,
  explore: Search,
  timing: Filter,
  csv: Database,
  optimize: Sparkles,
  refactor: Sparkles,
}

export function ChatEmptyState({
  title,
  description,
  prompts,
  loading,
  disabled,
  onSelect,
}: {
  title: string
  description: string
  prompts: HostSuggestedPrompt[]
  loading?: boolean
  disabled?: boolean
  onSelect: (prompt: string) => void
}) {
  return (
    <EmptyPanel
      icon={Sparkles}
      title={title}
      description={description}
      ghost="rows"
      size="md"
      align="start"
      className="py-4"
      contentClassName="max-w-none"
      action={
        prompts.length > 0 ? (
          <div className="flex w-full flex-col gap-1">
            {prompts.map((prompt) => {
              const Icon = PROMPT_ICONS[prompt.id]
              return (
                <Button
                  key={prompt.id}
                  type="button"
                  variant="outline"
                  className={cn(
                    'h-auto w-full justify-start gap-2 px-2.5 py-1.5 text-left transition-colors',
                    'hover:bg-muted/80'
                  )}
                  disabled={loading || disabled}
                  onClick={() => onSelect(prompt.prompt)}
                >
                  {Icon ? (
                    <Icon
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  ) : null}
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium text-sm">{prompt.label}</span>
                    {prompt.hint ? (
                      <span className="text-muted-foreground text-xs">{prompt.hint}</span>
                    ) : null}
                  </span>
                </Button>
              )
            })}
          </div>
        ) : undefined
      }
    />
  )
}
