import type { ScmProviderId } from './scm-remote-url'

const TITLES: Record<ScmProviderId, string> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  bitbucket: 'Bitbucket',
  'bitbucket-server': 'Bitbucket',
  'azure-devops': 'Azure DevOps',
  gitea: 'Gitea',
  sourcehut: 'SourceHut',
  git: 'Git',
}

/** Compact brand marks (lucide dropped brand icons). */
export function ScmProviderIcon({
  provider,
  className,
}: {
  provider: ScmProviderId
  className?: string
}) {
  const title = TITLES[provider]
  const pathProps = { className, viewBox: '0 0 24 24', fill: 'currentColor' as const }

  switch (provider) {
    case 'github':
      return (
        <svg {...pathProps}>
          <title>{title}</title>
          <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
        </svg>
      )
    case 'gitlab':
      return (
        <svg {...pathProps}>
          <title>{title}</title>
          <path d="M22.65 14.39 12 22.13 1.35 14.39a.84.84 0 0 1-.3-.94l1.22-3.78 2.44-7.51A.42.42 0 0 1 5.5 2a.43.43 0 0 1 .4.27l2.26 6.67h7.68l2.26-6.67a.42.42 0 0 1 .4-.27.42.42 0 0 1 .41.31l2.44 7.51 1.22 3.78a.84.84 0 0 1-.3.94z" />
        </svg>
      )
    case 'bitbucket':
    case 'bitbucket-server':
      return (
        <svg {...pathProps}>
          <title>{title}</title>
          <path d="M.778 1.213a.768.768 0 0 0-.768.892l3.263 19.81c.084.5.515.868 1.022.873H19.95a.772.772 0 0 0 .77-.646l3.27-20.03a.768.768 0 0 0-.768-.891zM14.52 15.53H9.522L8.17 8.466h7.561z" />
        </svg>
      )
    case 'azure-devops':
      return (
        <svg {...pathProps}>
          <title>{title}</title>
          <path d="M0 8.877 7.057 2.4l7.057 2.743v13.714L7.057 21.6 0 15.123V8.877zm7.057 9.943 4.8-2.057V7.2L7.057 5.143v13.677zM24 6.857v10.286L17.486 21.6V2.4L24 6.857z" />
        </svg>
      )
    case 'gitea':
      return (
        <svg {...pathProps}>
          <title>{title}</title>
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.95 13.18c-.22.4-.66.55-1.05.33l-2.48-1.36c-.65.45-1.42.71-2.24.71a3.8 3.8 0 0 1-3.8-3.8 3.8 3.8 0 0 1 3.8-3.8 3.8 3.8 0 0 1 3.8 3.8c0 .5-.1.98-.28 1.41l2.48 1.36c.4.22.55.66.33 1.05l-.56 1z" />
        </svg>
      )
    case 'sourcehut':
      return (
        <svg {...pathProps}>
          <title>{title}</title>
          <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z" />
        </svg>
      )
    default:
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <title>{title}</title>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
        </svg>
      )
  }
}
