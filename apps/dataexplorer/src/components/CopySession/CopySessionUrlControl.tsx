import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@4d/ui'
import { ChevronDown, Copy, Download, Loader2, Pencil, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from '~/i18n'
import {
  COPY_SESSION_NO_COOKIES,
  type CopySessionBrowserId,
  type CopySessionStatus,
  DEFAULT_COPY_SESSION_PATH,
} from '~/lib/copy-session'
import {
  mobileMenuCollisionProps,
  mobileMenuContentClass,
  mobileMenuHeaderClass,
  mobileMenuItemClass,
} from '~/lib/mobile-menu'
import { isMobileShell } from '~/lib/platform'

type BrowserOption = { id: CopySessionBrowserId; openWith: string }

type CopySessionUrlControlProps = {
  compact?: boolean
  show: boolean
  catalogPath: string
  onCatalogPathChange: (path: string) => void
  status: CopySessionStatus
  browsers: BrowserOption[]
  onSignIn: () => void
  onCopyLink: () => Promise<unknown>
  onOpenWith: (id?: CopySessionBrowserId) => void
  onDownloadSingleton: () => Promise<unknown>
}

const BROWSER_LABEL: Record<CopySessionBrowserId, 'chrome' | 'firefox' | 'safari' | 'edge'> = {
  chrome: 'chrome',
  firefox: 'firefox',
  safari: 'safari',
  edge: 'edge',
}

export function CopySessionUrlControl({
  compact = false,
  show,
  catalogPath,
  onCatalogPathChange,
  status,
  browsers,
  onSignIn,
  onCopyLink,
  onOpenWith,
  onDownloadSingleton,
}: CopySessionUrlControlProps) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const [pathDraft, setPathDraft] = useState(catalogPath)
  const waiting = status === 'waiting'

  if (!show) return null

  const iconClass = compact ? 'h-3 w-3' : 'h-3.5 w-3.5'
  const btnClass = compact ? 'h-5 rounded-sm px-1 text-[10px]' : 'h-8 rounded-md px-2 text-xs'
  const itemClass = mobile ? mobileMenuItemClass() : 'gap-2'

  const browserItems = (
    <>
      <DropdownMenuItem className={itemClass} onSelect={() => onOpenWith()}>
        {t('connectionScreen.copySessionOpenDefault')}
      </DropdownMenuItem>
      {browsers.map((browser) => (
        <DropdownMenuItem
          key={browser.id}
          className={itemClass}
          onSelect={() => onOpenWith(browser.id)}
        >
          {t(`connectionScreen.copySessionBrowser.${BROWSER_LABEL[browser.id]}`)}
        </DropdownMenuItem>
      ))}
    </>
  )

  return (
    <div
      className={cn(
        'absolute top-1/2 right-0.5 z-10 flex -translate-y-1/2 items-center',
        compact ? 'gap-0' : 'gap-0.5'
      )}
    >
      <Button
        type="button"
        variant="ghost"
        className={cn(btnClass, 'text-primary hover:text-primary')}
        onClick={() => void onSignIn()}
        disabled={waiting}
        aria-label={t('connectionScreen.copySessionSignInAria')}
      >
        {waiting ? <Loader2 className={cn(iconClass, 'animate-spin')} aria-hidden /> : null}
        {t('connectionScreen.copySessionSignIn')}
      </Button>
      <Popover
        onOpenChange={(open) => {
          if (open) setPathDraft(catalogPath)
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(compact ? 'h-5 w-5' : 'h-8 w-8', 'text-muted-foreground')}
            aria-label={t('connectionScreen.copySessionEditPath')}
          >
            <Pencil className={iconClass} />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          collisionPadding={mobile ? 16 : undefined}
          className={cn('space-y-2 p-3', mobile ? 'w-[min(calc(100vw-2rem),20rem)]' : 'w-80')}
        >
          <p className="text-xs font-medium">{t('connectionScreen.copySessionEditPath')}</p>
          <p className="text-muted-foreground text-[11px]">
            {t('connectionScreen.copySessionEditPathHint')}
          </p>
          <Input
            value={pathDraft}
            onChange={(e) => setPathDraft(e.target.value)}
            className="h-7 font-mono text-xs"
            spellCheck={false}
          />
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 text-xs"
              onClick={() => {
                setPathDraft(DEFAULT_COPY_SESSION_PATH)
                onCatalogPathChange(DEFAULT_COPY_SESSION_PATH)
              }}
            >
              {t('connectionScreen.copySessionResetPath')}
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-6 text-xs"
              onClick={() => onCatalogPathChange(pathDraft.trim() || DEFAULT_COPY_SESSION_PATH)}
            >
              {t('connectionScreen.copySessionSavePath')}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(compact ? 'h-5 w-5' : 'h-8 w-8', 'text-muted-foreground')}
            aria-label={t('connectionScreen.copySessionMoreAria')}
          >
            <ChevronDown className={iconClass} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          {...(mobile ? mobileMenuCollisionProps : {})}
          className={mobile ? mobileMenuContentClass() : 'w-52'}
        >
          <DropdownMenuItem
            className={itemClass}
            onSelect={() => {
              void onCopyLink()
            }}
          >
            <Copy className={mobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            {t('connectionScreen.copySessionCopyLink')}
          </DropdownMenuItem>
          {mobile ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel
                className={mobileMenuHeaderClass('font-medium text-muted-foreground text-xs')}
              >
                {t('connectionScreen.copySessionOpenWith')}
              </DropdownMenuLabel>
              {browserItems}
              <DropdownMenuSeparator />
            </>
          ) : (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {t('connectionScreen.copySessionOpenWith')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>{browserItems}</DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          <DropdownMenuItem
            className={itemClass}
            onSelect={() => {
              void onDownloadSingleton()
            }}
          >
            <Download className={mobile ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
            {t('connectionScreen.copySessionDownloadClass')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

type CopySessionStatusBannerProps = {
  compact?: boolean
  status: CopySessionStatus
  error: string | null
  onCancel: () => void
}

export function CopySessionStatusBanner({
  compact = false,
  status,
  error,
  onCancel,
}: CopySessionStatusBannerProps) {
  const { t } = useTranslation()
  if (status === 'idle') return null
  const textClass = compact ? 'text-[11px]' : 'text-xs'
  if (status === 'waiting') {
    return (
      <div
        className={cn('text-muted-foreground flex items-center justify-between gap-2', textClass)}
      >
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          {t('connectionScreen.copySessionWaiting')}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-5 px-1.5 text-[11px]"
          onClick={onCancel}
        >
          <X className="mr-0.5 h-3 w-3" />
          {t('connectionScreen.copySessionCancelWait')}
        </Button>
      </div>
    )
  }
  if (status === 'received') {
    return (
      <p className={cn('text-success', textClass)}>{t('connectionScreen.copySessionReceived')}</p>
    )
  }
  if (status === 'error') {
    return (
      <p className={cn('text-destructive', textClass)} role="alert">
        {error === COPY_SESSION_NO_COOKIES
          ? t('connectionScreen.copySessionNoCookies')
          : error || t('connectionScreen.copySessionError')}
      </p>
    )
  }
  return null
}
