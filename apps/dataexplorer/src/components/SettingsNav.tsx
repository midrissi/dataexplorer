import { Button, cn, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import {
  Bot,
  Database,
  Keyboard,
  Layers,
  LayoutGrid,
  Palette,
  Settings2,
  UserCircle,
} from 'lucide-react'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'
import type { SettingsPageId } from '~/lib/settings-pages'

const NAV: Array<{
  id: SettingsPageId
  icon: LucideIcon
  labelKey: string
  desktopOnly?: boolean
}> = [
  { id: 'general', icon: Palette, labelKey: 'settings.navGeneral' },
  { id: 'database', icon: Database, labelKey: 'settings.navDatabase' },
  { id: 'profiles', icon: UserCircle, labelKey: 'settings.profiles' },
  { id: 'dataclasses', icon: Layers, labelKey: 'settings.dataclassAppearance' },
  { id: 'shortcuts', icon: Keyboard, labelKey: 'settings.keyboardShortcuts', desktopOnly: true },
  { id: 'ai', icon: Bot, labelKey: 'settings.navAi' },
  { id: 'widgets', icon: LayoutGrid, labelKey: 'settings.widgets', desktopOnly: true },
  { id: 'misc', icon: Settings2, labelKey: 'settings.misc' },
]

export function SettingsNav({
  page,
  onPageChange,
}: {
  page: SettingsPageId
  onPageChange: (page: SettingsPageId) => void
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const items = NAV.filter((item) => !item.desktopOnly || !mobile)

  if (mobile) {
    return (
      <Select value={page} onValueChange={(value) => onPageChange(value as SettingsPageId)}>
        <SelectTrigger className="h-11 w-full" aria-label={t('settings.title')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.id} value={item.id}>
              {t(item.labelKey)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    )
  }

  return (
    <nav
      className="border-border bg-muted/20 flex h-full w-52 shrink-0 flex-col gap-0.5 border-r px-2 py-3"
      aria-label={t('settings.title')}
    >
      {items.map((item) => {
        const Icon = item.icon
        const selected = page === item.id
        return (
          <Button
            key={item.id}
            type="button"
            variant="ghost"
            size="xs"
            className={cn(
              'h-8 w-full justify-start gap-2 px-2 text-xs',
              selected && 'bg-background text-foreground font-medium shadow-xs'
            )}
            aria-current={selected ? 'page' : undefined}
            onClick={() => onPageChange(item.id)}
          >
            <Icon className="text-muted-foreground h-3.5 w-3.5 shrink-0" aria-hidden />
            {t(item.labelKey)}
          </Button>
        )
      })}
    </nav>
  )
}
