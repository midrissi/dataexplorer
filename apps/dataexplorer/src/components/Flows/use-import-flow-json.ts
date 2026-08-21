import { useToast } from '@4d/ui'
import { useTranslation } from '~/i18n'
import { useFlowsStore } from '~/store/flows'

/** Import a flow JSON document and surface success / failure toasts. */
export function useImportFlowJson() {
  const { t } = useTranslation()
  const toast = useToast()
  const importFlowJson = useFlowsStore((s) => s.importFlowJson)

  return (text: string) => {
    const result = importFlowJson(text)
    if (!result.ok) {
      toast.error(t('flows.importFailed', { error: result.error }))
      return result
    }
    toast.success(t('flows.importSuccess'))
    return result
  }
}
