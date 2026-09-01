import { Button, cn } from '@4d/ui'
import { CircleHelp } from 'lucide-react'
import { useId, useState } from 'react'
import { ChatChoiceOptionRow } from './chat-choice-option-row'
import type { ParsedChoiceMode } from './chat-choice-parse'

export function ChatChoiceCard({
  question,
  options,
  mode,
  labels,
  onSubmit,
  onDismiss,
}: {
  question?: string
  options: string[]
  mode: ParsedChoiceMode
  labels: {
    submit: string
    dismiss: string
    selectHint: string
  }
  onSubmit: (selected: string[]) => void
  onDismiss?: () => void
}) {
  const baseId = useId()
  const [selected, setSelected] = useState<string[]>([])

  const toggle = (option: string) => {
    if (mode === 'single' || mode === 'confirm') {
      onSubmit([option])
      return
    }
    setSelected((prev) =>
      prev.includes(option) ? prev.filter((entry) => entry !== option) : [...prev, option]
    )
  }

  return (
    <fieldset
      className={cn(
        'm-0 space-y-2.5 rounded-md border border-primary/35 bg-primary/5 p-2.5 text-foreground shadow-xs'
      )}
    >
      {question ? (
        <legend className="float-left mb-0 w-full">
          <span className="flex items-start gap-2">
            <CircleHelp className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            <span className="font-medium text-[12px] leading-snug">{question}</span>
          </span>
        </legend>
      ) : (
        <legend className="sr-only">{labels.selectHint}</legend>
      )}
      <p className="clear-both text-[10px] text-muted-foreground">{labels.selectHint}</p>
      <div
        className={cn('flex flex-col gap-1.5', mode === 'confirm' && 'flex-row flex-wrap gap-2')}
        role={mode === 'multi' ? 'group' : undefined}
      >
        {options.map((option, index) => (
          <ChatChoiceOptionRow
            key={option}
            index={index + 1}
            label={option}
            mode={mode}
            selected={selected.includes(option)}
            optionId={`${baseId}-${index}`}
            onSelect={() => toggle(option)}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {mode === 'multi' ? (
          <Button
            type="button"
            size="sm"
            className="h-7 text-[11px]"
            disabled={selected.length === 0}
            onClick={() => onSubmit(selected)}
          >
            {labels.submit}
          </Button>
        ) : null}
        {onDismiss ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 text-[11px] text-muted-foreground"
            onClick={onDismiss}
          >
            {labels.dismiss}
          </Button>
        ) : null}
      </div>
    </fieldset>
  )
}
