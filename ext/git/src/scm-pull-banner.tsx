import { Alert, AlertDescription, Button } from '@4d/ui'
import { ArrowDown, CloudDownload } from 'lucide-react'
import { useGitT } from './use-git-t'

/** Prominent offer to pull when the local branch is behind its upstream. */
export function ScmPullBanner({
  behind,
  upstream,
  busy,
  onPull,
}: {
  behind: number
  upstream: string | null
  busy: boolean
  onPull: () => void
}) {
  const t = useGitT()
  if (behind <= 0) return null

  const remote = upstream ?? t('ui.remote')

  return (
    <Alert variant="warning" className="mb-3 py-2">
      <CloudDownload aria-hidden />
      <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="font-medium text-[11px] text-foreground">
            {t('ui.pullBannerTitle', { count: String(behind) })}
          </p>
          <p className="text-[10px] text-muted-foreground leading-snug">
            {t('ui.pullBannerDescription', { upstream: remote, count: String(behind) })}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          className="h-7 shrink-0 gap-1.5 text-[11px]"
          disabled={busy}
          onClick={onPull}
        >
          <ArrowDown className="size-3.5" aria-hidden />
          {t('ui.pull')}
        </Button>
      </AlertDescription>
    </Alert>
  )
}
