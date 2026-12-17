import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@4d/ui'
import { BookOpen, Check, Copy, ExternalLink, FileText, Globe, Info, Package } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppBrandIcon } from '~/components/AppBrandIcon'
import { useTranslation } from '~/i18n'
import { OPEN_ABOUT_DIALOG_EVENT, onOpenAboutDialog } from '~/lib/about-dialog'
import { mobileCenteredDialogClass } from '~/lib/mobile-menu'
import { isMobileShell, isTauri } from '~/lib/platform'

type AppMeta = {
  appName: string
  version: string
  identifier: string
  tauriVersion: string
}

const UNKNOWN = '—'

const WEBSITE_URL = 'https://midrissi.github.io/4d-dataexplorer/'

const RESOURCES = [
  {
    id: 'guide',
    url: 'https://midrissi.github.io/4d-dataexplorer/guide/',
    icon: BookOpen,
  },
  {
    id: 'releaseNotes',
    url: 'https://midrissi.github.io/4d-dataexplorer/release-notes/',
    icon: FileText,
  },
  {
    id: 'restDocs',
    url: 'https://developer.4d.com/docs/REST/gettingStarted',
    icon: BookOpen,
  },
  {
    id: 'ordaDocs',
    url: 'https://developer.4d.com/docs/ORDA/overview',
    icon: BookOpen,
  },
  {
    id: 'github',
    url: 'https://github.com/midrissi/4d-dataexplorer',
    icon: Package,
  },
] as const

async function openExternal(url: string) {
  try {
    if (isTauri()) {
      const { openUrl } = await import('@tauri-apps/plugin-opener')
      await openUrl(url)
      return
    }
  } catch (error) {
    console.error('Failed to open URL via opener', url, error)
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

/**
 * About dialog shared by desktop (native menu) and mobile (Tools menu).
 * Open via {@link emitOpenAboutDialog}.
 */
export function AboutDialog() {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [meta, setMeta] = useState<AppMeta>({
    appName: t('app.title'),
    version: UNKNOWN,
    identifier: UNKNOWN,
    tauriVersion: UNKNOWN,
  })

  const refreshMeta = useCallback(async () => {
    try {
      const { getIdentifier, getName, getTauriVersion, getVersion } = await import(
        '@tauri-apps/api/app'
      )
      const [appName, version, identifier, tauriVersion] = await Promise.all([
        getName(),
        getVersion(),
        getIdentifier(),
        getTauriVersion(),
      ])
      setMeta({ appName, version, identifier, tauriVersion })
    } catch {
      setMeta({
        appName: t('app.title'),
        version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : UNKNOWN,
        identifier: UNKNOWN,
        tauriVersion: UNKNOWN,
      })
    }
  }, [t])

  useEffect(() => {
    const onOpen = () => {
      setOpen(true)
      setCopied(false)
      void refreshMeta()
    }
    const unsubscribe = onOpenAboutDialog(onOpen)
    window.addEventListener(OPEN_ABOUT_DIALOG_EVENT, onOpen)
    return () => {
      unsubscribe()
      window.removeEventListener(OPEN_ABOUT_DIALOG_EVENT, onOpen)
    }
  }, [refreshMeta])

  const detailsText = useMemo(
    () =>
      [
        `${t('desktopAbout.nameLabel')}: ${meta.appName}`,
        `${t('desktopAbout.versionLabel')}: ${meta.version}`,
        `${t('desktopAbout.identifierLabel')}: ${meta.identifier}`,
        `${t('desktopAbout.tauriLabel')}: ${meta.tauriVersion}`,
        `${t('desktopAbout.websiteLabel')}: ${WEBSITE_URL}`,
      ].join('\n'),
    [meta, t]
  )

  const copyDetails = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(detailsText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
    }
  }, [detailsText])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className={cn(
          'border-border overflow-hidden p-0 sm:max-w-md',
          mobile && mobileCenteredDialogClass('max-h-[min(90dvh,40rem)] overflow-y-auto p-0')
        )}
      >
        <div className="bg-primary/10 relative p-3">
          <div className="bg-primary/20 absolute -top-8 -right-8 h-20 w-20 rounded-full blur-2xl" />
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <AppBrandIcon className="h-5 w-5" />
              {t('desktopAbout.title')}
            </DialogTitle>
            <DialogDescription className="text-xs">{t('desktopAbout.subtitle')}</DialogDescription>
          </DialogHeader>

          <div className="relative mt-3 grid gap-1.5 sm:grid-cols-2">
            <div className="border-border/60 bg-background/80 rounded-md border px-2.5 py-2">
              <p className="text-muted-foreground text-xs">{t('desktopAbout.versionLabel')}</p>
              <p className="text-xs font-semibold">{meta.version}</p>
            </div>
            <div className="border-border/60 bg-background/80 rounded-md border px-2.5 py-2">
              <p className="text-muted-foreground text-xs">{t('desktopAbout.tauriLabel')}</p>
              <p className="text-xs font-semibold">{meta.tauriVersion}</p>
            </div>
          </div>

          <div className="border-border/60 bg-background/80 relative mt-2 rounded-md border px-2.5 py-2">
            <p className="text-muted-foreground text-xs">{t('desktopAbout.identifierLabel')}</p>
            <p className="font-mono text-xs">{meta.identifier}</p>
          </div>

          <div className="relative mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="border-border/60 bg-background/80 inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs">
              <Package className="h-3 w-3" />
              {meta.appName}
            </span>
            <span className="border-border/60 bg-background/80 inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs">
              <Info className="h-3 w-3" />
              {t('desktopAbout.builtWith')}
            </span>
          </div>
        </div>

        <div className="space-y-2 p-3">
          <button
            type="button"
            onClick={() => void openExternal(WEBSITE_URL)}
            className="border-border/60 bg-muted/20 hover:bg-muted/40 flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors"
          >
            <span className="border-primary/20 bg-primary/10 text-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border">
              <Globe className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="text-muted-foreground block text-xs">
                {t('desktopAbout.websiteLabel')}
              </span>
              <span className="block truncate text-xs font-medium">
                {t('desktopAbout.websiteTitle')}
              </span>
            </span>
            <ExternalLink className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
          </button>

          <div className="space-y-1.5">
            <p className="text-muted-foreground text-[11px] font-medium tracking-wide uppercase">
              {t('desktopAbout.resourcesLabel')}
            </p>
            <ul className="space-y-0.5">
              {RESOURCES.map((resource) => {
                const Icon = resource.icon
                return (
                  <li key={resource.id}>
                    <button
                      type="button"
                      onClick={() => void openExternal(resource.url)}
                      className="hover:bg-muted/50 flex h-7 w-full items-center gap-2 rounded-sm px-2 text-left text-xs transition-colors"
                    >
                      <Icon className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">
                        {t(`desktopAbout.resources.${resource.id}`)}
                      </span>
                      <ExternalLink className="text-muted-foreground/70 h-3 w-3 shrink-0" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <DialogFooter className="border-border border-t px-3 py-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => void copyDetails()}
          >
            {copied ? (
              <Check className="mr-1.5 h-3.5 w-3.5" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            {copied ? t('desktopAbout.copied') : t('desktopAbout.copyDetails')}
          </Button>
          <Button size="sm" className="h-8 text-xs" onClick={() => setOpen(false)}>
            {t('desktopAbout.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
