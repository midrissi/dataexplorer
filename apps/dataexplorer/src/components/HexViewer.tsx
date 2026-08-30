import { HexViewer as HexViewerBase, type HexViewerLabels, type HexViewerProps } from '@4d/ui'
import { useMemo } from 'react'
import { useTranslation } from '~/i18n'

export type { HexViewerLabels, HexViewerProps }

/** Data Explorer wrapper that binds HexViewer labels to app i18n. */
export function HexViewer({
  labels: labelsProp,
  ...props
}: Omit<HexViewerProps, 'labels'> & { labels?: Partial<HexViewerLabels> }) {
  const { t } = useTranslation()
  const labels = useMemo<Partial<HexViewerLabels>>(
    () => ({
      title: t('hexViewer.title'),
      subtitle: t('hexViewer.subtitle'),
      empty: t('hexViewer.empty'),
      offset: t('hexViewer.offset'),
      ascii: t('hexViewer.ascii'),
      copyHex: t('hexViewer.copyHex'),
      copyAscii: t('hexViewer.copyAscii'),
      clearSelection: t('hexViewer.clearSelection'),
      statusOffset: t('hexViewer.statusOffset'),
      statusByte: t('hexViewer.statusByte'),
      statusSelection: t('hexViewer.statusSelection'),
      selectionCount: t('hexViewer.selectionCount'),
      noSelection: t('hexViewer.noSelection'),
      copied: t('common.copied'),
      ...labelsProp,
    }),
    [labelsProp, t]
  )
  return <HexViewerBase {...props} labels={labels} />
}
