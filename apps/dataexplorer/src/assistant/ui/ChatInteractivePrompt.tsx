import { Button, Checkbox, RadioGroup, RadioGroupItem } from '@4d/ui'
import { useAssistantActions } from '@4djs/assistant'
import {
  type ChatActivityStep,
  isInteractiveChatTool,
  parseChoicesArgs,
  parseConfirmationArgs,
  REQUEST_CHOICES_TOOL,
  REQUEST_CONFIRMATION_TOOL,
} from '@4djs/assistant/core'
import { useState } from 'react'
import { useTranslation } from '~/i18n'

export function ChatInteractivePrompt({ step }: { step: ChatActivityStep }) {
  const { t } = useTranslation()
  const { submitInteractiveToolResult, cancelInteractiveToolResult } = useAssistantActions()
  const callId = step.callId
  const [selected, setSelected] = useState<string[]>([])

  if (!callId || !isInteractiveChatTool(step.name)) return null

  if (step.name === REQUEST_CONFIRMATION_TOOL) {
    let args: ReturnType<typeof parseConfirmationArgs>
    try {
      args = parseConfirmationArgs(step.args)
    } catch {
      return null
    }
    return (
      <div className="mt-1.5 space-y-2 rounded-md border border-border bg-muted/30 p-2">
        <p className="text-foreground text-sm">{args.message}</p>
        {args.action ? <p className="text-muted-foreground text-xs">{args.action}</p> : null}
        <div className="flex justify-end gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => cancelInteractiveToolResult(callId)}
          >
            {args.cancelLabel || t('aiActions.cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => submitInteractiveToolResult(callId, { confirmed: true })}
          >
            {args.confirmLabel || t('aiActions.confirmAction')}
          </Button>
        </div>
      </div>
    )
  }

  if (step.name === REQUEST_CHOICES_TOOL) {
    let args: ReturnType<typeof parseChoicesArgs>
    try {
      args = parseChoicesArgs(step.args)
    } catch {
      return null
    }
    const toggle = (id: string) => {
      setSelected((curr) => {
        if (args.allowMultiple) {
          return curr.includes(id) ? curr.filter((item) => item !== id) : [...curr, id]
        }
        return [id]
      })
    }
    return (
      <div className="mt-1.5 space-y-2 rounded-md border border-border bg-muted/30 p-2">
        <p className="text-foreground text-sm">{args.message}</p>
        {args.allowMultiple ? (
          <ul className="space-y-1">
            {args.options.map((option) => (
              <li key={option.id}>
                <label
                  htmlFor={`choice-${option.id}`}
                  className="flex cursor-pointer items-start gap-2 text-sm"
                >
                  <Checkbox
                    id={`choice-${option.id}`}
                    checked={selected.includes(option.id)}
                    onCheckedChange={() => toggle(option.id)}
                  />
                  <span>
                    <span className="font-medium text-foreground">{option.label}</span>
                    {option.description ? (
                      <span className="mt-0.5 block text-muted-foreground text-xs">
                        {option.description}
                      </span>
                    ) : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <RadioGroup value={selected[0] ?? ''} onValueChange={(id) => setSelected([id])}>
            {args.options.map((option) => (
              <label
                key={option.id}
                htmlFor={`radio-${option.id}`}
                className="flex cursor-pointer items-start gap-2 text-sm"
              >
                <RadioGroupItem id={`radio-${option.id}`} value={option.id} />
                <span>
                  <span className="font-medium text-foreground">{option.label}</span>
                  {option.description ? (
                    <span className="mt-0.5 block text-muted-foreground text-xs">
                      {option.description}
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </RadioGroup>
        )}
        <div className="flex justify-end gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => cancelInteractiveToolResult(callId)}
          >
            {t('aiActions.cancel')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={selected.length === 0}
            onClick={() => submitInteractiveToolResult(callId, { selected })}
          >
            {args.submitLabel || t('common.save')}
          </Button>
        </div>
      </div>
    )
  }

  return null
}
