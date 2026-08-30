import { isPdfPreviewPath, mimeTypeForPath, useNativeBridge } from '@4d/ide-host'
import { cn } from '@4d/ui'
import { FileWarning, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { tryGetGitService } from './git-runtime'
import { useGitT } from './use-git-t'

type SideView =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'ready'; url: string }
  | { status: 'error'; message: string }

function MediaSidePane({
  label,
  path,
  view,
  onDisplayFailed,
}: {
  label: string
  path: string
  view: SideView
  onDisplayFailed: () => void
}) {
  const t = useGitT()
  const isPdf = isPdfPreviewPath(path)

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col border-border/60 border-r last:border-r-0">
      <div className="flex shrink-0 items-center border-border/60 border-b bg-muted/30 px-3 py-1.5">
        <span className="truncate font-medium text-[11px] text-muted-foreground">{label}</span>
      </div>
      <div
        className={cn(
          'flex min-h-0 flex-1 items-center justify-center overflow-auto p-3',
          !isPdf &&
            'bg-[length:16px_16px] bg-[linear-gradient(45deg,#00000008_25%,transparent_25%,transparent_75%,#00000008_75%),linear-gradient(45deg,#00000008_25%,transparent_25%,transparent_75%,#00000008_75%)] bg-[position:0_0,8px_8px]'
        )}
      >
        {view.status === 'loading' ? (
          <div className="flex flex-col items-center gap-2 text-muted-foreground text-xs">
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
            <span>{t('diff.media.loading')}</span>
          </div>
        ) : null}
        {view.status === 'empty' ? (
          <p className="px-4 text-center text-muted-foreground text-xs">{t('diff.media.empty')}</p>
        ) : null}
        {view.status === 'error' ? (
          <div className="flex max-w-xs flex-col items-center gap-2 px-4 text-center" role="alert">
            <FileWarning className="size-5 text-destructive" aria-hidden />
            <p className="font-medium text-foreground text-xs">{t('diff.media.failed')}</p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">{view.message}</p>
          </div>
        ) : null}
        {view.status === 'ready' && isPdf ? (
          <iframe title={label} src={view.url} className="h-full w-full border-0 bg-muted/20" />
        ) : null}
        {view.status === 'ready' && !isPdf ? (
          <img
            src={view.url}
            alt={label}
            className="max-h-full max-w-full object-contain shadow-sm"
            onError={onDisplayFailed}
          />
        ) : null}
      </div>
    </div>
  )
}

function revokeBlob(url: string | null) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
}

type LoadedSide = {
  view: SideView
  blobUrl: string | null
  tempPath: string | null
}

export function DiffMediaViewer({
  path,
  kind,
  commitHash,
  originalLabel,
  modifiedLabel,
}: {
  path: string
  kind: 'working' | 'staged' | 'commit' | 'conflict'
  commitHash?: string
  originalLabel: string
  modifiedLabel: string
}) {
  const t = useGitT()
  const bridge = useNativeBridge()
  const [original, setOriginal] = useState<SideView>({ status: 'loading' })
  const [modified, setModified] = useState<SideView>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    let originalBlob: string | null = null
    let modifiedBlob: string | null = null
    let originalTemp: string | null = null
    let modifiedTemp: string | null = null
    const service = tryGetGitService()

    const clearOwned = () => {
      revokeBlob(originalBlob)
      revokeBlob(modifiedBlob)
      originalBlob = null
      modifiedBlob = null
      if (originalTemp) {
        void service?.removeTempFile(originalTemp)
        originalTemp = null
      }
      if (modifiedTemp) {
        void service?.removeTempFile(modifiedTemp)
        modifiedTemp = null
      }
    }

    const failBoth = (message: string) => {
      setOriginal({ status: 'error', message })
      setModified({ status: 'error', message })
    }

    if (!service || !bridge) {
      failBoth(t('diff.media.unavailable'))
      return
    }

    const loadSide = async (filePath: string | null, isTemp: boolean): Promise<LoadedSide> => {
      if (!filePath) return { view: { status: 'empty' }, blobUrl: null, tempPath: null }
      const mime = mimeTypeForPath(path)
      try {
        if (bridge.readFileBytes) {
          const { bytes } = await bridge.readFileBytes(filePath)
          if (isTemp) await service.removeTempFile(filePath)
          if (cancelled) return { view: { status: 'empty' }, blobUrl: null, tempPath: null }
          const blobUrl = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type: mime }))
          return { view: { status: 'ready', url: blobUrl }, blobUrl, tempPath: null }
        }

        const src = await bridge.getFileUrl(filePath)
        if (cancelled || !src) {
          if (isTemp) await service.removeTempFile(filePath)
          return {
            view: {
              status: 'error',
              message: t('diff.media.unavailable'),
            },
            blobUrl: null,
            tempPath: null,
          }
        }
        return {
          view: { status: 'ready', url: src },
          blobUrl: null,
          tempPath: isTemp ? filePath : null,
        }
      } catch (err) {
        if (isTemp) await service.removeTempFile(filePath)
        const message = err instanceof Error ? err.message : String(err)
        return {
          view: { status: 'error', message: message || t('diff.media.failed') },
          blobUrl: null,
          tempPath: null,
        }
      }
    }

    const load = () => {
      setOriginal({ status: 'loading' })
      setModified({ status: 'loading' })
      clearOwned()

      void service
        .resolveDiffMediaSources(path, kind, commitHash)
        .then(async (sources) => {
          if (cancelled) {
            if (sources.original.isTemp && sources.original.filePath) {
              await service.removeTempFile(sources.original.filePath)
            }
            if (sources.modified.isTemp && sources.modified.filePath) {
              await service.removeTempFile(sources.modified.filePath)
            }
            return
          }

          const [left, right] = await Promise.all([
            loadSide(sources.original.filePath, sources.original.isTemp),
            loadSide(sources.modified.filePath, sources.modified.isTemp),
          ])

          if (cancelled) {
            revokeBlob(left.blobUrl)
            revokeBlob(right.blobUrl)
            if (left.tempPath) await service.removeTempFile(left.tempPath)
            if (right.tempPath) await service.removeTempFile(right.tempPath)
            return
          }

          originalBlob = left.blobUrl
          modifiedBlob = right.blobUrl
          originalTemp = left.tempPath
          modifiedTemp = right.tempPath
          setOriginal(left.view)
          setModified(right.view)
        })
        .catch((err) => {
          if (cancelled) return
          failBoth(err instanceof Error ? err.message : String(err))
        })
    }

    load()
    const unsub = service.subscribe(() => {
      if (kind === 'commit') return
      load()
    })

    return () => {
      cancelled = true
      unsub()
      clearOwned()
    }
  }, [bridge, path, kind, commitHash, t])

  return (
    <div className="flex h-full min-h-0">
      <MediaSidePane
        label={originalLabel}
        path={path}
        view={original}
        onDisplayFailed={() => setOriginal({ status: 'error', message: t('diff.media.failed') })}
      />
      <MediaSidePane
        label={modifiedLabel}
        path={path}
        view={modified}
        onDisplayFailed={() => setModified({ status: 'error', message: t('diff.media.failed') })}
      />
    </div>
  )
}
