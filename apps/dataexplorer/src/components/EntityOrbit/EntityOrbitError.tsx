import { Alert, AlertDescription, AlertTitle, Button } from '@4d/ui'
import { useTranslation } from '~/i18n'

type EntityOrbitErrorProps = {
  message: string
  onRetry: () => void
}

export function EntityOrbitError({ message, onRetry }: EntityOrbitErrorProps) {
  const { t } = useTranslation()

  return (
    <div className="flex h-full items-center justify-center px-6">
      <Alert variant="destructive" className="max-w-md">
        <AlertTitle>{t('entityOrbit.loadError')}</AlertTitle>
        <AlertDescription className="mt-1 text-destructive">{message}</AlertDescription>
        <Button size="sm" variant="outline" className="mt-3" onClick={onRetry}>
          {t('entityOrbit.retry')}
        </Button>
      </Alert>
    </div>
  )
}
