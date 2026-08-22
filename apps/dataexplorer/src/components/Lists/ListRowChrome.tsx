import {
  Button,
  cn,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { CircleAlert, Trash2 } from 'lucide-react'
import type { MutableRefObject, ReactNode } from 'react'
import { useTranslation } from '~/i18n'
import type { PickListDeclaration, PickListKind, PickListScope } from '~/lib/env'
import { mobileMenuCollisionProps, mobileMenuContentClass } from '~/lib/mobile-menu'
import { isMobileShell } from '~/lib/platform'
import { ListRowActionsMenu } from './ListRowActionsMenu'

export function ListRowChrome({
  entry,
  nameIssue,
  placeholder,
  pendingFocusId,
  onNameChange,
  onTypeChange,
  onRemove,
  onRemoveExcept,
  transferTargets,
  onMoveTo,
  onDuplicateTo,
  children,
  trailing,
  trailingClassName,
}: {
  entry: PickListDeclaration
  nameIssue: 'invalid' | 'duplicate' | null
  placeholder: string
  pendingFocusId: MutableRefObject<string | null>
  onNameChange: (name: string) => void
  onTypeChange: (type: PickListKind) => void
  onRemove: () => void
  onRemoveExcept: () => void
  transferTargets: { value: PickListScope; label: string }[]
  onMoveTo: (scope: PickListScope) => void
  onDuplicateTo: (scope: PickListScope) => void
  children: ReactNode
  trailing: ReactNode
  trailingClassName?: string
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const nameOk = nameIssue === null
  const nameErrorLabel =
    nameIssue === 'duplicate'
      ? t('lists.nameDuplicate')
      : nameIssue === 'invalid'
        ? t('lists.nameInvalid')
        : undefined
  const nameErrorId = `list-name-error-${entry.id}`

  const nameInput = (
    <Input
      ref={(el) => {
        if (el && pendingFocusId.current === entry.id) {
          el.focus()
          pendingFocusId.current = null
        }
      }}
      className={cn(
        'min-w-0 font-mono',
        mobile ? 'h-9 text-sm' : 'h-7 text-[10px]',
        !nameOk && 'border-destructive pr-6 focus-visible:ring-destructive'
      )}
      aria-label={t('lists.name')}
      aria-invalid={!nameOk || undefined}
      aria-describedby={!nameOk ? nameErrorId : undefined}
      placeholder={placeholder}
      value={entry.name}
      onChange={(event) => onNameChange(event.target.value)}
    />
  )

  const nameField = (
    <div className="relative w-full min-w-0">
      {nameInput}
      {nameErrorLabel ? (
        <>
          <TooltipProvider delayDuration={250}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-1.5 text-destructive"
                  aria-label={nameErrorLabel}
                  onMouseDown={(event) => event.preventDefault()}
                >
                  <CircleAlert className={mobile ? 'size-4' : 'size-3.5'} aria-hidden />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" align="center">
                {nameErrorLabel}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <span id={nameErrorId} className="sr-only">
            {nameErrorLabel}
          </span>
        </>
      ) : null}
    </div>
  )

  const typeSelect = (
    <div className="focus-ring-wrap min-w-0">
      <Select value={entry.type} onValueChange={(value) => onTypeChange(value as PickListKind)}>
        <SelectTrigger
          className={mobile ? 'h-9 w-full text-sm' : 'h-7 min-w-0 text-[10px]'}
          aria-label={t('lists.type')}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          className={mobile ? mobileMenuContentClass() : undefined}
          {...(mobile ? mobileMenuCollisionProps : {})}
        >
          <SelectItem value="dataclass" className={mobile ? 'min-h-12 py-3 text-sm' : undefined}>
            {t('lists.typeDataclass')}
          </SelectItem>
          <SelectItem value="hardcoded" className={mobile ? 'min-h-12 py-3 text-sm' : undefined}>
            {t('lists.typeHardcoded')}
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  )

  const deleteButton = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('text-muted-foreground hover:text-destructive', mobile ? 'h-9 w-9' : 'h-7 w-7')}
      aria-label={t('lists.remove')}
      title={t('lists.remove')}
      onClick={(event) => {
        if (event.shiftKey) {
          onRemoveExcept()
          return
        }
        onRemove()
      }}
    >
      <Trash2 className={mobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden />
    </Button>
  )

  const actions = (
    <div className={trailingClassName ?? cn('flex items-center', mobile ? 'gap-1' : 'gap-0.5')}>
      {trailing}
      <ListRowActionsMenu
        targets={transferTargets}
        onMoveTo={onMoveTo}
        onDuplicateTo={onDuplicateTo}
      />
      {deleteButton}
    </div>
  )

  if (mobile) {
    return (
      <fieldset
        aria-label={entry.name.trim() || t('lists.newEntry')}
        className="space-y-2.5 rounded-md border border-border/60 bg-background/60 px-3 py-3"
      >
        <div className="flex items-center gap-1.5">
          {nameField}
          {actions}
        </div>
        <div className="space-y-1">
          <span className="font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
            {t('lists.type')}
          </span>
          {typeSelect}
        </div>
        <div className="min-w-0">{children}</div>
      </fieldset>
    )
  }

  return (
    <fieldset
      aria-label={entry.name.trim() || t('lists.newEntry')}
      className="grid min-h-9 grid-cols-[9rem_7rem_minmax(0,1fr)_auto] items-center gap-1.5 rounded-md border border-border/60 bg-background/60 px-1.5 py-1 transition-colors hover:bg-muted/20"
    >
      {nameField}
      {typeSelect}
      <div className="min-w-0">{children}</div>
      {actions}
    </fieldset>
  )
}
