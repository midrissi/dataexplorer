import { Button } from '@4d/ui'
import { Component, type ComponentType, type ErrorInfo, type ReactNode } from 'react'
import { useIdeTranslation } from '../i18n/provider'

type BoundaryProps = {
  extensionId: string
  children: ReactNode
}

type BoundaryState = {
  error: Error | null
}

/**
 * Isolates extension-provided React trees so a render crash stays in the
 * contribution surface instead of taking down the workbench.
 */
export class ExtensionSurfaceBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[extensions] ${this.props.extensionId} UI crashed:`, error, info.componentStack)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <ExtensionCrashFallback
          extensionId={this.props.extensionId}
          error={this.state.error}
          onRetry={() => this.setState({ error: null })}
        />
      )
    }
    return this.props.children
  }
}

function ExtensionCrashFallback({
  extensionId,
  error,
  onRetry,
}: {
  extensionId: string
  error: Error
  onRetry: () => void
}) {
  const { t } = useIdeTranslation()
  return (
    <div
      className="flex h-full min-h-24 flex-col items-start justify-center gap-3 p-4 text-sm"
      role="alert"
    >
      <div className="space-y-1">
        <p className="text-destructive font-medium">
          {t('extensions.surfaceCrashTitle', { id: extensionId })}
        </p>
        <p className="text-muted-foreground">{t('extensions.surfaceCrashBody')}</p>
        <p className="text-muted-foreground font-mono text-xs">{error.message}</p>
      </div>
      <Button type="button" size="sm" variant="outline" onClick={onRetry}>
        {t('extensions.surfaceCrashRetry')}
      </Button>
    </div>
  )
}

/** Wrap a contribution component so render errors are contained. */
export function wrapExtensionComponent<P extends object>(
  extensionId: string,
  Inner: ComponentType<P>
): ComponentType<P> {
  function ExtensionSurface(props: P) {
    return (
      <ExtensionSurfaceBoundary extensionId={extensionId}>
        <Inner {...props} />
      </ExtensionSurfaceBoundary>
    )
  }
  ExtensionSurface.displayName = `ExtensionSurface(${extensionId}/${Inner.displayName ?? (Inner.name || 'Anonymous')})`
  return ExtensionSurface
}
