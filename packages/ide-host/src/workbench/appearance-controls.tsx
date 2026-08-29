import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@4d/ui'
import { Languages, Moon, Palette, Sun } from 'lucide-react'
import { IDE_LOCALES, type IdeLocale } from '../i18n/messages'
import { useIdeTranslation } from '../i18n/provider'
import { useIdeTheme, useIdeThemeName } from '../providers/theme-provider'
import { LocaleFlag } from './locale-flag'

const THEME_SWATCHES: Record<string, string> = {
  slate: '#334155',
  tangerine: '#ea580c',
  'violet-bloom': '#7c3aed',
  graphite: '#3f3f46',
  aurora: '#06b6d4',
  vercel: '#171717',
}

const LOCALE_LABELS: Record<IdeLocale, string> = {
  en: 'English',
  fr: 'Français',
  nl: 'Nederlands',
  de: 'Deutsch',
  es: 'Español',
  it: 'Italiano',
}

export function AppearanceControls({ className }: { className?: string }) {
  const { t, locale, setLocale } = useIdeTranslation()
  const { themeName, setThemeName, availableThemes } = useIdeThemeName()
  const { theme, toggleTheme } = useIdeTheme()

  const wrapTrigger = (trigger: React.ReactNode, label: string) => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{trigger}</TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )

  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      <DropdownMenu modal={false}>
        {wrapTrigger(
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label={t('appearance.language')}
            >
              <Languages className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>,
          t('appearance.language')
        )}
        <DropdownMenuContent align="end" side="top" className="w-44">
          {IDE_LOCALES.map((id) => (
            <DropdownMenuItem
              key={id}
              onClick={() => {
                if (locale !== id) setLocale(id)
              }}
              className={cn(
                'flex items-center gap-2',
                locale === id && 'bg-primary text-primary-foreground'
              )}
            >
              <LocaleFlag locale={id} />
              <span className="min-w-0 flex-1">{LOCALE_LABELS[id]}</span>
              {locale === id ? <span className="ml-auto text-xs">✓</span> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu modal={false}>
        {wrapTrigger(
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              aria-label={t('appearance.colorTheme')}
            >
              <Palette className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>,
          t('appearance.colorTheme')
        )}
        <DropdownMenuContent align="end" side="top" className="w-48">
          {Object.entries(availableThemes).map(([key, themeOption]) => (
            <DropdownMenuItem
              key={key}
              onClick={() => setThemeName(key as typeof themeName)}
              className={cn(
                'flex items-center gap-2',
                themeName === key && 'bg-primary text-primary-foreground'
              )}
            >
              <div
                className="h-4 w-4 shrink-0 rounded-full border"
                style={{ background: THEME_SWATCHES[key] ?? '#171717' }}
              />
              <span className="min-w-0 flex-1">{themeOption.name}</span>
              {themeName === key ? <span className="ml-auto text-xs">✓</span> : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {wrapTrigger(
        <Button
          variant="ghost"
          size="icon"
          className="relative h-6 w-6"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? t('appearance.lightMode') : t('appearance.darkMode')}
        >
          <Sun className="h-3 w-3 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-3 w-3 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>,
        theme === 'dark' ? t('appearance.lightMode') : t('appearance.darkMode')
      )}
    </div>
  )
}
