import { Button, cn, SegmentedControl } from '@4d/ui'
import { Download, List, Upload } from 'lucide-react'
import { useRef } from 'react'
import { ListsEditor } from '~/components/Lists/ListsEditor'
import { useTranslation } from '~/i18n'
import { downloadBytes } from '~/lib/download-bytes'
import { applyListsImport, type ListsExport, type PickListScope } from '~/lib/env'
import { isMobileShell } from '~/lib/platform'
import { getCurrentBaseId } from '~/lib/storage'
import { useListsStore } from '~/store/lists'
import { type ListsScope, useActiveListsTab, useTabsStore } from '~/store/tabs'

async function downloadJson(filename: string, data: unknown) {
  await downloadBytes({
    filename,
    bytes: new TextEncoder().encode(`${JSON.stringify(data, null, 2)}\n`),
    mime: 'application/json',
  })
}

export function ListsPage() {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const fileRef = useRef<HTMLInputElement>(null)
  const tab = useActiveListsTab()
  const setListsScope = useTabsStore((s) => s.setListsScope)
  const revision = useListsStore((s) => s.revision)
  const getLists = useListsStore((s) => s.getLists)
  const setLists = useListsStore((s) => s.setLists)
  const getScopedLists = useListsStore((s) => s.getScopedLists)
  void revision

  const hasBase = Boolean(getCurrentBaseId())
  const storedScope: ListsScope =
    tab?.scope === 'profile' || tab?.scope === 'base' || tab?.scope === 'globals'
      ? tab.scope
      : 'globals'
  const scope: ListsScope = storedScope === 'base' && !hasBase ? 'globals' : storedScope

  const setScope = (value: ListsScope) => {
    if (!tab) return
    setListsScope(tab.id, value)
  }

  const count = getLists(scope).filter((entry) => entry.name.trim()).length

  const scopeHint =
    scope === 'globals'
      ? t('lists.globalsHint')
      : scope === 'profile'
        ? t('lists.profileHint')
        : t('lists.baseHint')

  const exportAll = () => {
    const scoped = getScopedLists()
    const payload: ListsExport = {
      version: 1,
      globals: scoped.globals,
      profile: scoped.profile,
      ...(hasBase ? { base: scoped.base } : {}),
    }
    void downloadJson('dataexplorer-lists.json', payload)
  }

  const onImportFile = async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as unknown
      const imported = applyListsImport(parsed, { hasBase })
      if (!imported) return
      if (imported.globals) setLists('globals', imported.globals)
      if (imported.profile) setLists('profile', imported.profile)
      if (imported.base) setLists('base', imported.base)
    } catch {
      // ignore invalid files
    }
  }

  const scopeOptions = [
    { value: 'globals' as const, label: t('lists.globals') },
    { value: 'profile' as const, label: t('lists.profile') },
    { value: 'base' as const, label: t('lists.base') },
  ].filter((opt) => opt.value !== 'base' || hasBase)

  return (
    <div
      className={cn('flex h-full min-h-0 flex-col overflow-hidden', mobile ? 'p-2' : 'p-3 md:p-4')}
    >
      <div className="border-border/70 bg-muted/10 flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border shadow-xs">
        <div
          className={cn(
            'border-border/60 bg-muted/25 flex shrink-0 items-center gap-2 border-b px-2',
            mobile ? 'py-1.5' : 'flex-wrap py-1'
          )}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <List
              className={cn('text-muted-foreground shrink-0', mobile ? 'h-4 w-4' : 'h-3.5 w-3.5')}
              aria-hidden
            />
            <p className={cn('font-medium', mobile ? 'text-sm' : 'text-xs')}>{t('lists.title')}</p>
            {count > 0 ? (
              <span className="bg-background/80 text-muted-foreground rounded-full border px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                {count}
              </span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size={mobile ? 'icon' : 'sm'}
              className={cn('text-muted-foreground', mobile ? 'h-9 w-9' : 'h-6 px-2 text-[11px]')}
              onClick={exportAll}
              aria-label={t('lists.export')}
            >
              <Upload className={cn(mobile ? 'h-4 w-4' : 'mr-1 h-3.5 w-3.5')} aria-hidden />
              {mobile ? null : t('lists.export')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size={mobile ? 'icon' : 'sm'}
              className={cn('text-muted-foreground', mobile ? 'h-9 w-9' : 'h-6 px-2 text-[11px]')}
              onClick={() => fileRef.current?.click()}
              aria-label={t('lists.import')}
            >
              <Download className={cn(mobile ? 'h-4 w-4' : 'mr-1 h-3.5 w-3.5')} aria-hidden />
              {mobile ? null : t('lists.import')}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void onImportFile(file)
                e.target.value = ''
              }}
            />
          </div>
        </div>

        <div
          className={cn(
            'border-border/50 flex shrink-0 gap-1.5 border-b px-2',
            mobile ? 'flex-col py-2' : 'flex-wrap items-center gap-2 py-1.5'
          )}
        >
          <SegmentedControl
            value={scope}
            options={scopeOptions}
            onValueChange={(value) => setScope(value as PickListScope)}
            aria-label={t('lists.title')}
            size={mobile ? 'md' : 'sm'}
            fullWidth={mobile}
          />
          <p
            className={cn(
              'text-muted-foreground',
              mobile ? 'text-[11px] leading-snug' : 'min-w-0 flex-1 truncate text-[10px]'
            )}
          >
            {scopeHint}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <ListsEditor scope={scope} onMovedTo={setScope} />
        </div>
      </div>
    </div>
  )
}
