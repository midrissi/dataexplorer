import { Button } from '@4d/ui'
import { FolderGit2, GitBranchPlus } from 'lucide-react'
import { useGitT } from './use-git-t'

export function ScmNoRepoState({
  error,
  busy,
  onInit,
}: {
  error: string | null
  busy: boolean
  onInit: () => void
}) {
  const t = useGitT()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="border-border bg-muted/40 text-muted-foreground flex size-12 items-center justify-center rounded-2xl border">
        <FolderGit2 className="size-5" aria-hidden />
      </div>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">{t('ui.noRepo')}</p>
        <p className="text-muted-foreground max-w-[16rem] text-[11px] leading-relaxed">
          {error ?? t('ui.noRepoHint')}
        </p>
      </div>
      <Button type="button" size="sm" className="gap-1.5" disabled={busy} onClick={onInit}>
        <GitBranchPlus className="size-3.5" aria-hidden />
        {t('ui.initRepo')}
      </Button>
    </div>
  )
}

export function ScmCleanState() {
  const t = useGitT()
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <div className="bg-success/10 text-success flex size-10 items-center justify-center rounded-full">
        <span className="text-sm font-semibold" aria-hidden>
          ✓
        </span>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-medium">{t('ui.clean')}</p>
        <p className="text-muted-foreground text-[11px]">{t('ui.cleanHint')}</p>
      </div>
    </div>
  )
}
