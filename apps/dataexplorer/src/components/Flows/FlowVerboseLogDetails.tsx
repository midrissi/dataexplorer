import { Alert, AlertDescription, cn } from '@4d/ui'
import { CircleAlert } from 'lucide-react'
import { ObjectTree } from '~/components/Console/ObjectTree'
import { useTranslation } from '~/i18n'
import { isMobileShell } from '~/lib/platform'

export function FlowVerboseLogDetails({
  inputs,
  outputs,
  error,
}: {
  inputs: unknown
  outputs: unknown
  error?: string
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()

  return (
    <div
      className={cn(
        'fade-in-0 slide-in-from-top-1 mt-1 animate-in space-y-0.5 border-border/40 border-l pb-1 pl-2 duration-150',
        mobile ? 'ml-3' : 'ml-5'
      )}
    >
      {inputs !== undefined ? <ObjectTree label={t('flows.verboseInputs')} value={inputs} /> : null}
      {outputs !== undefined ? (
        <ObjectTree label={t('flows.verboseOutputs')} value={outputs} />
      ) : null}
      {error ? (
        <Alert variant="destructive" className="mt-1 py-1.5">
          <CircleAlert aria-hidden />
          <AlertDescription className="font-mono text-[11px] leading-snug">
            {error}
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
