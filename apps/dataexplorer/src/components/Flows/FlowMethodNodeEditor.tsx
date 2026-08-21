import { Button, Checkbox, cn, Label } from '@4d/ui'
import { ExternalLink } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EnvThisProvider } from '~/components/Environments/env-this-context'
import {
  createDefaultMethodQueryParams,
  hasExtraMethodQueryParams,
  resolveMethodQueryParams,
} from '~/components/MethodExecutor/default-method-query-params'
import { MethodAdvancedSection } from '~/components/MethodExecutor/MethodAdvancedSection'
import { MethodSelector } from '~/components/MethodExecutor/MethodSelector'
import {
  flushPendingWrapperText,
  MethodWrapperEditor,
} from '~/components/MethodExecutor/MethodWrapperEditor'
import { DEFAULT_METHOD_WRAPPER_TEXT } from '~/components/MethodExecutor/method-json-snippets'
import { parseParamsText } from '~/components/MethodExecutor/parse-params-text'
import {
  flushPendingArgumentValues,
  RuntimeArgumentsEditor,
  withPositionalNames,
} from '~/components/MethodExecutor/RuntimeArgumentsEditor'
import {
  type MethodCatalogItem,
  useMethodCatalog,
} from '~/components/MethodExecutor/useMethodCatalog'
import { QueryExplainToggle } from '~/components/QueryExplain/QueryExplainToggle'
import { RequestHeadersParamsEditor } from '~/components/RequestKeyValue'
import { useTranslation } from '~/i18n'
import { buildMethodThis } from '~/lib/env/this-context-builders'
import { methodConfigToSeed, seedToMethodConfig } from '~/lib/flows/method-config'
import type { MethodConfig } from '~/lib/flows/types'
import { areQueryExplainParamsEnabled, setQueryExplainParams } from '~/lib/query-explain/params'
import type { HttpKeyValuePair } from '~/store/http-client-types'
import type {
  MethodExecutorSeed,
  MethodScope,
  RuntimeArgument,
} from '~/store/method-executor-types'
import { useTabsStore } from '~/store/tabs'

const COMMIT_MS = 250

function seedFromConfig(config: Record<string, unknown>): MethodExecutorSeed {
  const seed = methodConfigToSeed(config)
  return {
    ...seed,
    queryParams: resolveMethodQueryParams(seed.queryParams),
    headers: seed.headers ?? [],
    wrapperText: seed.wrapperText ?? DEFAULT_METHOD_WRAPPER_TEXT,
  }
}

export function FlowMethodNodeEditor({
  nodeId,
  config,
  onChange,
}: {
  nodeId: string
  config: Record<string, unknown>
  onChange: (next: MethodConfig) => void
}) {
  const { t } = useTranslation()
  const openMethodExecutorTab = useTabsStore((s) => s.openMethodExecutorTab)
  const catalog = useMethodCatalog()
  const [draft, setDraft] = useState(() => seedFromConfig(config))
  const draftRef = useRef(draft)
  draftRef.current = draft
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const awaitJobRef = useRef((config as MethodConfig).awaitJob)
  awaitJobRef.current = (config as MethodConfig).awaitJob

  const [advancedOpen, setAdvancedOpen] = useState(
    () =>
      Boolean(draft.wrapperEnabled) ||
      hasExtraMethodQueryParams(draft.queryParams) ||
      Boolean(draft.headers?.length)
  )

  useEffect(() => {
    void nodeId
    const next = seedFromConfig(config)
    setDraft(next)
    setAdvancedOpen(
      Boolean(next.wrapperEnabled) ||
        hasExtraMethodQueryParams(next.queryParams) ||
        Boolean(next.headers?.length)
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only resync on node switch
  }, [nodeId, config])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      flushPendingArgumentValues()
      const flushedWrapper = draftRef.current.wrapperEnabled ? flushPendingWrapperText() : undefined
      const live: MethodExecutorSeed = {
        ...draftRef.current,
        wrapperText: flushedWrapper !== undefined ? flushedWrapper : draftRef.current.wrapperText,
      }
      if (flushedWrapper !== undefined && flushedWrapper !== draftRef.current.wrapperText) {
        draftRef.current = live
        setDraft(live)
      }
      onChangeRef.current(seedToMethodConfig(live, awaitJobRef.current))
    }, COMMIT_MS)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    return () => {
      flushPendingArgumentValues()
      const flushedWrapper = draftRef.current.wrapperEnabled ? flushPendingWrapperText() : undefined
      const live: MethodExecutorSeed = {
        ...draftRef.current,
        wrapperText: flushedWrapper !== undefined ? flushedWrapper : draftRef.current.wrapperText,
      }
      onChangeRef.current(seedToMethodConfig(live, awaitJobRef.current))
    }
  }, [])

  const updateDraft = (patch: Partial<MethodExecutorSeed>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const methodThis = useMemo(
    () =>
      buildMethodThis({
        scope: draft.scope,
        methodName: draft.methodName,
        dataClass: draft.dataClass,
        singletonName: draft.singletonName,
        key: draft.key === undefined ? '' : String(draft.key),
        entitySetId: draft.entitySetId ?? '',
        filter: draft.filter ?? '',
        orderby: draft.orderby ?? '',
        arguments: draft.arguments ?? [],
        wrapperText: draft.wrapperText ?? '',
        wrapperEnabled: Boolean(draft.wrapperEnabled),
        queryParams: draft.queryParams ?? [],
        headers: draft.headers ?? [],
      }),
    [draft]
  )

  const chooseMethod = (item: MethodCatalogItem) => {
    const sameTarget =
      item.scope === draft.scope &&
      (item.scope === 'catalog' ||
        (item.scope === 'singleton'
          ? item.singletonName === draft.singletonName
          : item.dataClass === draft.dataClass))
    updateDraft({
      scope: item.scope,
      methodName: item.methodName,
      dataClass: item.dataClass,
      singletonName: item.singletonName,
      allowedOnHTTPGET: item.allowedOnHTTPGET,
      useGet: false,
      wrapperEnabled: false,
      wrapperText: DEFAULT_METHOD_WRAPPER_TEXT,
      arguments: withPositionalNames(parseParamsText(item.paramsText)),
      key: sameTarget ? draft.key : undefined,
      entitySetId: sameTarget ? draft.entitySetId : undefined,
      filter: sameTarget ? draft.filter : undefined,
      orderby: sameTarget ? draft.orderby : undefined,
    })
  }

  const clearMethod = () => {
    updateDraft({
      methodName: '',
      arguments: [],
      wrapperEnabled: false,
      wrapperText: DEFAULT_METHOD_WRAPPER_TEXT,
      queryParams: createDefaultMethodQueryParams(),
      headers: [],
      useGet: false,
      allowedOnHTTPGET: false,
    })
  }

  const onScopeChange = (scope: MethodScope) => {
    updateDraft({
      scope,
      methodName: '',
      arguments: [],
      dataClass: '',
      singletonName: '',
      key: undefined,
      entitySetId: undefined,
      filter: undefined,
      orderby: undefined,
      allowedOnHTTPGET: false,
      useGet: false,
      wrapperEnabled: false,
      wrapperText: DEFAULT_METHOD_WRAPPER_TEXT,
    })
  }

  const argumentsList = draft.arguments ?? []
  const queryParams = draft.queryParams ?? createDefaultMethodQueryParams()
  const headers = draft.headers ?? []
  const advancedBadgeCount =
    (draft.wrapperEnabled ? 1 : 0) +
    queryParams.filter((pair) => pair.enabled && pair.key.trim()).length +
    headers.filter((pair) => pair.enabled && pair.key.trim()).length

  return (
    <EnvThisProvider value={methodThis}>
      <div className="space-y-3">
        <MethodSelector
          scope={draft.scope}
          methodName={draft.methodName}
          dataClass={draft.dataClass ?? ''}
          singletonName={draft.singletonName ?? ''}
          keyValue={draft.key === undefined ? '' : String(draft.key)}
          entitySetId={draft.entitySetId ?? ''}
          methods={catalog.methods}
          dataClasses={catalog.dataClasses}
          singletons={catalog.singletons}
          catalogLoading={catalog.loading}
          catalogError={catalog.error}
          onScopeChange={onScopeChange}
          onChooseMethod={chooseMethod}
          onClearMethod={clearMethod}
          onDataClassChange={(v) => updateDraft({ dataClass: v })}
          onSingletonNameChange={(v) => updateDraft({ singletonName: v })}
          onKeyChange={(v) => updateDraft({ key: v })}
          onEntitySetIdChange={(v) => updateDraft({ entitySetId: v })}
        />

        {draft.methodName ? (
          <>
            <RuntimeArgumentsEditor
              argumentsList={argumentsList}
              dataClasses={catalog.dataClasses}
              onChange={(next: RuntimeArgument[]) => updateDraft({ arguments: next })}
            />

            <MethodAdvancedSection
              open={advancedOpen}
              onOpenChange={setAdvancedOpen}
              badgeCount={advancedBadgeCount}
            >
              <MethodWrapperEditor
                enabled={Boolean(draft.wrapperEnabled)}
                onEnabledChange={(next) => {
                  updateDraft({
                    wrapperEnabled: next,
                    ...(next ? { useGet: false } : {}),
                  })
                  if (next) setAdvancedOpen(true)
                }}
                value={draft.wrapperText ?? DEFAULT_METHOD_WRAPPER_TEXT}
                onChange={(next) => {
                  updateDraft({
                    wrapperText: next,
                    ...(next.trim() ? { useGet: false } : {}),
                  })
                }}
              />
              <RequestHeadersParamsEditor
                params={queryParams}
                headers={headers}
                onParamsChange={(next: HttpKeyValuePair[]) => updateDraft({ queryParams: next })}
                onHeadersChange={(next: HttpKeyValuePair[]) => updateDraft({ headers: next })}
                thisRoot={methodThis}
              />
            </MethodAdvancedSection>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <QueryExplainToggle
                checked={areQueryExplainParamsEnabled(queryParams)}
                onCheckedChange={(checked) =>
                  updateDraft({
                    queryParams: setQueryExplainParams(queryParams, checked),
                  })
                }
              />
              {draft.allowedOnHTTPGET ? (
                <Label
                  className={cn('flex items-center gap-2 text-xs')}
                  title={draft.wrapperEnabled ? t('methodExecutor.wrapperRequiresPost') : undefined}
                >
                  <Checkbox
                    checked={Boolean(draft.useGet)}
                    disabled={Boolean(draft.wrapperEnabled)}
                    onCheckedChange={(checked) => updateDraft({ useGet: checked === true })}
                  />
                  {t('methodExecutor.executeWithGet')}
                </Label>
              ) : (
                <span className="text-muted-foreground text-xs">
                  {t('methodExecutor.postRequest')}
                </span>
              )}
            </div>
          </>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          onClick={() => {
            flushPendingArgumentValues()
            openMethodExecutorTab(seedToMethodConfig(draftRef.current, awaitJobRef.current))
          }}
        >
          <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
          {t('flows.openInMethodExecutor')}
        </Button>
      </div>
    </EnvThisProvider>
  )
}
