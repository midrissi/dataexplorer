import { useNativeBridge } from '@4d/ide-host'
import { cn } from '@4d/ui'
import { ExternalLink } from 'lucide-react'
import { ScmProviderIcon } from './scm-provider-icon'
import type { ScmCommitLink } from './scm-remote-url'

export function ScmRemoteRow({
  link,
  showRemoteName,
}: {
  link: ScmCommitLink
  showRemoteName: boolean
}) {
  const bridge = useNativeBridge()

  const open = () => {
    void (
      bridge?.openExternalUrl(link.url) ??
      Promise.resolve(window.open(link.url, '_blank', 'noopener,noreferrer'))
    )
  }

  const title =
    showRemoteName && link.remoteName
      ? `${link.remoteName} · ${link.providerLabel}: ${link.repoLabel}`
      : `${link.providerLabel}: ${link.repoLabel}`

  return (
    <button
      type="button"
      className={cn(
        'group flex w-full min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left text-[11px]',
        'outline-none transition-colors hover:bg-muted/60',
        'focus-visible:ring-2 focus-visible:ring-ring'
      )}
      title={title}
      onClick={open}
    >
      <ScmProviderIcon provider={link.provider} className="size-3.5 shrink-0 text-foreground/80" />
      <span className="min-w-0 flex-1 truncate">
        {showRemoteName && link.remoteName ? (
          <span className="text-muted-foreground">{link.remoteName} · </span>
        ) : null}
        <span className="font-medium text-foreground/90">{link.providerLabel}</span>
        <span className="text-muted-foreground"> {link.repoLabel}</span>
      </span>
      <ExternalLink
        className="size-3 shrink-0 text-muted-foreground opacity-60 transition-opacity group-hover:opacity-100"
        aria-hidden
      />
    </button>
  )
}
