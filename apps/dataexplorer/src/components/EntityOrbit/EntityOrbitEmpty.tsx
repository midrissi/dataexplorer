import { Button } from '@4d/ui'
import { GitBranch } from 'lucide-react'
import { EmptyPanel } from '~/components/EmptyPanel'
import { useTranslation } from '~/i18n'

type EntityOrbitEmptyProps = {
  canUseSelection: boolean
  onUseSelection: () => void
}

export function EntityOrbitEmpty({ canUseSelection, onUseSelection }: EntityOrbitEmptyProps) {
  const { t } = useTranslation()
  return (
    <EmptyPanel
      icon={GitBranch}
      badgeTone="primary"
      title={t('entityOrbit.emptyTitle')}
      description={t('entityOrbit.emptyDescription')}
      ghost="cards"
      size="lg"
      className="h-full min-h-0"
      action={
        canUseSelection ? (
          <Button size="sm" onClick={onUseSelection}>
            {t('entityOrbit.useSelected')}
          </Button>
        ) : null
      }
    />
  )
}
