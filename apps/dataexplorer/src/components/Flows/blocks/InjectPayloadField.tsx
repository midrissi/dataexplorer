import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import { useMemo } from 'react'
import { flushPendingArgumentValues } from '~/components/MethodExecutor/arg-input'
import { CustomArgumentEditor } from '~/components/MethodExecutor/CustomArgumentEditor'
import { kindLabel } from '~/components/MethodExecutor/runtime-argument-kind'
import { ScalarValueInput } from '~/components/MethodExecutor/ScalarValueInput'
import { useTranslation } from '~/i18n'
import {
  applyInjectKind,
  argumentToInjectPatch,
  asPayloadType,
  INJECT_RUNTIME_KINDS,
  type InjectKindOption,
  injectConfigToArgument,
  injectKindFromPayloadType,
} from '~/lib/flows/blocks/inject-argument'
import type { RuntimeArgument } from '~/store/method-executor-types'

const KIND_OPTIONS: InjectKindOption[] = [...INJECT_RUNTIME_KINDS, 'timestamp']

function isScalarArgument(
  argument: RuntimeArgument
): argument is Extract<RuntimeArgument, { kind: 'string' | 'number' | 'boolean' | 'date' }> {
  return (
    argument.kind === 'string' ||
    argument.kind === 'number' ||
    argument.kind === 'boolean' ||
    argument.kind === 'date'
  )
}

export function InjectPayloadField({
  nodeId,
  config,
  onChange,
}: {
  nodeId: string
  config: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
}) {
  const { t } = useTranslation()
  const payloadType = asPayloadType(config.payloadType)
  const selectedKind = injectKindFromPayloadType(payloadType)
  const argument = useMemo(
    () => injectConfigToArgument(config, `inject-payload-${nodeId}`),
    [config, nodeId]
  )

  const patchArgument = (next: RuntimeArgument) => {
    onChange({ ...config, ...argumentToInjectPatch(next) })
  }

  const changeKind = (kind: InjectKindOption) => {
    flushPendingArgumentValues()
    onChange({ ...config, ...applyInjectKind(argument, kind) })
  }

  const kindSelect = (
    <Select value={selectedKind} onValueChange={(value) => changeKind(value as InjectKindOption)}>
      <SelectTrigger className="text-muted-foreground hover:bg-muted/60 hover:text-foreground h-6 w-34 shrink-0 justify-between gap-1 border-0 bg-transparent px-1.5 text-[11px] shadow-none focus:ring-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {KIND_OPTIONS.map((kind) => (
          <SelectItem key={kind} value={kind}>
            {kind === 'timestamp' ? t('flows.injectTypes.timestamp') : kindLabel(kind, t)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )

  return (
    <div
      className="bg-background w-full overflow-hidden rounded-md border"
      data-runtime-arguments=""
    >
      <div className="flex min-w-0 items-stretch">
        <div className="flex min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden px-1">
          {selectedKind === 'timestamp' ? (
            <p className="text-muted-foreground px-1 py-1 text-[11px] leading-snug">
              {t('flows.injectTimestampHint')}
            </p>
          ) : selectedKind === 'custom' ? (
            <span className="text-muted-foreground px-1 font-mono text-xs">
              {argument.sourceType ?? 'Variant'}
            </span>
          ) : isScalarArgument(argument) ? (
            <ScalarValueInput argument={argument} onChange={patchArgument} />
          ) : null}
        </div>
        <div className="flex shrink-0 items-center self-center">{kindSelect}</div>
      </div>
      {argument.kind === 'custom' && selectedKind === 'custom' ? (
        <CustomArgumentEditor argument={argument} onChange={patchArgument} />
      ) : null}
    </div>
  )
}
