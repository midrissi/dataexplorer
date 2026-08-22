import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@4d/ui'
import { Copy, FolderInput, MoreHorizontal } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { PickListScope } from '~/lib/env'
import {
  mobileMenuCollisionProps,
  mobileMenuContentClass,
  mobileMenuItemClass,
} from '~/lib/mobile-menu'
import { isMobileShell } from '~/lib/platform'

export function ListRowActionsMenu({
  targets,
  onMoveTo,
  onDuplicateTo,
}: {
  targets: { value: PickListScope; label: string }[]
  onMoveTo: (scope: PickListScope) => void
  onDuplicateTo: (scope: PickListScope) => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  if (targets.length === 0) return null

  const itemClass = mobile ? mobileMenuItemClass() : undefined
  const contentClass = mobile ? mobileMenuContentClass() : 'w-44'
  const collision = mobile ? mobileMenuCollisionProps : {}

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={mobile ? 'h-9 w-9 text-muted-foreground' : 'h-7 w-7 text-muted-foreground'}
          aria-label={t('lists.rowActions')}
          title={t('lists.rowActions')}
        >
          <MoreHorizontal className={mobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={contentClass} {...collision}>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            className={
              mobile
                ? mobileMenuItemClass('[&_svg]:size-4')
                : 'gap-2 [&_svg]:size-3.5 [&_svg]:shrink-0'
            }
          >
            <FolderInput />
            {t('lists.moveTo')}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            className={mobile ? mobileMenuContentClass() : undefined}
            {...collision}
          >
            {targets.map((target) => (
              <DropdownMenuItem
                key={`move-${target.value}`}
                className={itemClass}
                onSelect={() => onMoveTo(target.value)}
              >
                {target.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            className={
              mobile
                ? mobileMenuItemClass('[&_svg]:size-4')
                : 'gap-2 [&_svg]:size-3.5 [&_svg]:shrink-0'
            }
          >
            <Copy />
            {t('lists.duplicateTo')}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            className={mobile ? mobileMenuContentClass() : undefined}
            {...collision}
          >
            {targets.map((target) => (
              <DropdownMenuItem
                key={`dup-${target.value}`}
                className={itemClass}
                onSelect={() => onDuplicateTo(target.value)}
              >
                {target.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
