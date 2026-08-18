import { buttonVariants, ClickToCopy, cn } from '@4d/ui'
import { Copy } from 'lucide-react'
import { useTranslation } from '~/i18n'

export function TrustedFolderCopyButton({
  value,
  label,
  variant = 'outline',
  className,
}: {
  value: string
  label: string
  variant?: 'outline' | 'ghost'
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <ClickToCopy
      value={value}
      tooltipLabel={t('common.clickToCopy')}
      tooltipCopiedLabel={t('common.copied')}
      aria-label={label}
      className={cn(
        buttonVariants({ variant, size: 'xs' }),
        'w-full justify-start font-normal',
        className
      )}
    >
      <Copy className="h-3 w-3" />
      {label}
    </ClickToCopy>
  )
}
