import { createUri } from '@4d/ide-extension-api'
import {
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@4d/ui'
import { Pin, X } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { type EditorTab, useWorkbenchStore } from './workbench-store'

export interface TabBarProps {
  getDocument?: (uri: ReturnType<typeof createUri>) => { isDirty: boolean } | undefined
}

const TAB_SCROLL_CLASS =
  'flex min-w-0 flex-1 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

export function TabBar({ getDocument }: TabBarProps) {
  const { t } = useIdeTranslation()
  const tabs = useWorkbenchStore((s) => s.tabs)
  const activeTabUri = useWorkbenchStore((s) => s.activeTabUri)
  const setActiveTab = useWorkbenchStore((s) => s.setActiveTab)
  const closeTab = useWorkbenchStore((s) => s.closeTab)
  const closeOtherTabs = useWorkbenchStore((s) => s.closeOtherTabs)
  const closeAllTabs = useWorkbenchStore((s) => s.closeAllTabs)
  const closeTabsToRight = useWorkbenchStore((s) => s.closeTabsToRight)
  const pinTab = useWorkbenchStore((s) => s.pinTab)
  const scrollRef = useRef<HTMLDivElement>(null)

  const onWheel = useCallback((event: React.WheelEvent) => {
    if (!scrollRef.current || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return
    scrollRef.current.scrollLeft += event.deltaY
  }, [])

  if (tabs.length === 0) return null

  return (
    <div className="flex h-8 shrink-0 border-b border-border bg-muted/20">
      <div ref={scrollRef} className={TAB_SCROLL_CLASS} onWheel={onWheel}>
        {tabs.map((tab) => (
          <TabItem
            key={tab.uri.path}
            tab={tab}
            isActive={tab.uri.path === activeTabUri}
            isDirty={getDocument?.(tab.uri)?.isDirty ?? tab.isDirty}
            onSelect={() => setActiveTab(tab.uri)}
            onClose={() => closeTab(tab.uri)}
            onMiddleClick={() => !tab.isPinned && closeTab(tab.uri)}
            onCloseOthers={() => closeOtherTabs(tab.uri)}
            onCloseAll={() => closeAllTabs()}
            onCloseToRight={() => closeTabsToRight(tab.uri)}
            onTogglePin={() => pinTab(tab.uri)}
            t={t}
          />
        ))}
      </div>
    </div>
  )
}

function TabItem({
  tab,
  isActive,
  isDirty,
  onSelect,
  onClose,
  onMiddleClick,
  onCloseOthers,
  onCloseAll,
  onCloseToRight,
  onTogglePin,
  t,
}: {
  tab: EditorTab
  isActive: boolean
  isDirty?: boolean
  onSelect: () => void
  onClose: () => void
  onMiddleClick: () => void
  onCloseOthers: () => void
  onCloseAll: () => void
  onCloseToRight: () => void
  onTogglePin: () => void
  t: (key: string) => string
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
      <div
        className={cn(
          'group relative -mb-px flex h-8 max-w-[220px] shrink-0 items-stretch border-r border-border/50 font-medium text-xs transition-colors',
          isActive
            ? 'z-10 border-b-background bg-background text-foreground'
            : 'border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground',
        )}
        onContextMenu={(event) => {
          event.preventDefault()
          setMenuOpen(true)
        }}
      >
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5"
          onClick={onSelect}
          onMouseDown={(event) => {
            if (event.button === 1) {
              event.preventDefault()
              onMiddleClick()
            }
          }}
        >
          {tab.isPinned ? <Pin className="size-3 shrink-0 opacity-70" /> : null}
          <span className="truncate">{tab.label}</span>
          {isDirty ? (
            <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-label="Modified" />
          ) : null}
        </button>
        {!tab.isPinned ? (
          <button
            type="button"
            className="flex w-7 shrink-0 items-center justify-center opacity-0 transition-opacity hover:bg-muted/60 group-hover:opacity-100"
            aria-label={t('workbench.closeTab')}
            onClick={(event) => {
              event.stopPropagation()
              onClose()
            }}
          >
            <X className="size-3" />
          </button>
        ) : null}
      </div>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            onClose()
          }}
        >
          {t('workbench.closeTab')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            onCloseOthers()
          }}
        >
          {t('workbench.closeOtherTabs')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            onCloseToRight()
          }}
        >
          {t('workbench.closeTabsToRight')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            onCloseAll()
          }}
        >
          {t('workbench.closeAllTabs')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => {
            setMenuOpen(false)
            onTogglePin()
          }}
        >
          {tab.isPinned ? 'Unpin Tab' : 'Pin Tab'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
