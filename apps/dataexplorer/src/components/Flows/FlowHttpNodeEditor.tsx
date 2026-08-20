import { Button, cn, Input, SegmentedControl } from '@4d/ui'
import { CodeEditor } from '@4d/ui/code-editor'
import { Binary, Braces, CircleOff, ExternalLink, Link2, List } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FormDataEditor } from '~/components/HttpClient/FormDataEditor'
import { RequestHeadersParamsEditor } from '~/components/RequestKeyValue'
import { KeyValueEditor } from '~/components/RequestKeyValue/KeyValueEditor'
import { SuggestInput } from '~/components/SuggestInput'
import { TrustedFileTemplateField } from '~/components/TrustedFolders/TrustedFileTemplateField'
import { useTranslation } from '~/i18n'
import { draftToHttpConfig, httpConfigToDraft } from '~/lib/flows/http-config'
import type { HttpConfig } from '~/lib/flows/types'
import { draftToHttpSeed, type HttpClientRequestDraft } from '~/lib/http-client'
import { getBaseUrl } from '~/lib/platform'
import { HTTP_METHODS, type HttpBodyMode, type HttpFormDataField } from '~/store/http-client-types'
import { useTabsStore } from '~/store/tabs'

const METHOD_OPTIONS = HTTP_METHODS.filter((m) => m !== 'CUSTOM')
const COMMIT_MS = 250

export function FlowHttpNodeEditor({
  nodeId,
  config,
  onChange,
}: {
  nodeId: string
  config: Record<string, unknown>
  onChange: (next: HttpConfig) => void
}) {
  const { t } = useTranslation()
  const openHttpClientTab = useTabsStore((s) => s.openHttpClientTab)
  const fileMapRef = useRef(new Map<string, File>())
  const [draft, setDraft] = useState(() => httpConfigToDraft(config))
  const draftRef = useRef(draft)
  draftRef.current = draft
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const currentOrigin = getBaseUrl()?.replace(/\/$/, '') ?? ''

  // Reload local draft when switching HTTP nodes (not on every parent keystroke).
  useEffect(() => {
    void nodeId
    setDraft(httpConfigToDraft(config))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only resync on node switch
  }, [nodeId, config])

  // Debounce persistence so typing does not rewrite the flow + canvas every key.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onChangeRef.current(draftToHttpConfig(draft))
    }, COMMIT_MS)
    return () => window.clearTimeout(timer)
  }, [draft])

  // Flush latest draft when leaving this node / unmounting.
  useEffect(() => {
    return () => {
      onChangeRef.current(draftToHttpConfig(draftRef.current))
    }
  }, [])

  const updateDraft = (patch: Partial<HttpClientRequestDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }

  const setBody = (patch: Partial<HttpClientRequestDraft['body']>) => {
    setDraft((prev) => ({ ...prev, body: { ...prev.body, ...patch } }))
  }

  const setBodyMode = (mode: HttpBodyMode) => {
    setBody({ mode })
  }

  const flushNow = () => {
    onChangeRef.current(draftToHttpConfig(draftRef.current))
  }

  const methodValue = draft.method === 'CUSTOM' ? draft.customMethod || 'CUSTOM' : draft.method

  const onMethodChange = (value: string) => {
    const upper = value.trim().toUpperCase() || 'GET'
    if ((METHOD_OPTIONS as string[]).includes(upper)) {
      updateDraft({ method: upper as HttpClientRequestDraft['method'], customMethod: '' })
      return
    }
    updateDraft({ method: 'CUSTOM', customMethod: upper })
  }

  const serverValue = draft.targetMode === 'current' ? currentOrigin : draft.customOrigin

  const onServerChange = (value: string) => {
    const trimmed = value.trim()
    if (!trimmed || trimmed === currentOrigin) {
      updateDraft({ targetMode: 'current', customOrigin: '' })
      return
    }
    updateDraft({ targetMode: 'custom', customOrigin: value })
  }

  const formDataFields: HttpFormDataField[] = draft.body.formData

  return (
    <div className="min-w-0 space-y-3">
      <div
        className={cn(
          'flex min-w-0 items-stretch overflow-hidden rounded-md border bg-muted/40',
          'h-7 focus-within:border-ring/60 focus-within:bg-background focus-within:ring-1 focus-within:ring-ring/30'
        )}
      >
        <SuggestInput
          className="w-16 shrink-0"
          inputClassName="h-full border-0 bg-transparent px-1.5 text-center font-semibold text-[11px] uppercase shadow-none focus-visible:ring-0"
          placeholder="GET"
          value={methodValue}
          onChange={onMethodChange}
          suggestions={METHOD_OPTIONS}
          aria-label={t('flows.httpMethod')}
          minListWidth={96}
        />
        <div className="my-1 w-px shrink-0 bg-border/80" aria-hidden />
        <SuggestInput
          className="w-[min(11rem,36%)] shrink-0"
          inputClassName={cn(
            'h-full border-0 bg-transparent px-1.5 font-mono text-[11px] shadow-none focus-visible:ring-0',
            draft.targetMode === 'current' ? 'text-muted-foreground' : 'text-foreground'
          )}
          placeholder={currentOrigin || 'https://example.com'}
          value={serverValue}
          onChange={onServerChange}
          suggestions={currentOrigin ? [currentOrigin] : []}
          aria-label={t('flows.httpTarget')}
          minListWidth={200}
        />
        <div className="my-1 w-px shrink-0 bg-border/80" aria-hidden />
        <Input
          className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-1.5 font-mono text-[11px] shadow-none focus-visible:ring-0"
          placeholder={t('flows.httpPath')}
          value={draft.path}
          onChange={(e) => updateDraft({ path: e.target.value })}
          onBlur={flushNow}
          aria-label={t('flows.httpPath')}
        />
      </div>

      <RequestHeadersParamsEditor
        params={draft.params}
        headers={draft.headers}
        onParamsChange={(params) => updateDraft({ params })}
        onHeadersChange={(headers) => updateDraft({ headers })}
        defaultTab="headers"
        className="rounded-md border border-border/60"
      />

      <div className="space-y-2">
        <SegmentedControl
          aria-label={t('flows.httpBody')}
          value={draft.body.mode}
          onValueChange={setBodyMode}
          size="sm"
          options={[
            { value: 'none', label: t('httpClient.bodyNone'), icon: CircleOff },
            { value: 'raw', label: t('httpClient.bodyRaw'), icon: Braces },
            { value: 'urlencoded', label: t('httpClient.bodyUrlencoded'), icon: Link2 },
            { value: 'form-data', label: t('httpClient.bodyFormData'), icon: List },
            { value: 'binary', label: t('httpClient.bodyBinary'), icon: Binary },
          ]}
        />

        {draft.body.mode === 'raw' ? (
          <div className="overflow-hidden rounded-md border border-border/60">
            <CodeEditor
              value={draft.body.raw}
              onChange={(raw) => setBody({ raw })}
              height={120}
              language={draft.body.rawLanguage === 'json' ? 'json' : 'plaintext'}
              showLineNumbers={false}
              toolbar
              onBlur={flushNow}
            />
          </div>
        ) : null}

        {draft.body.mode === 'urlencoded' ? (
          <KeyValueEditor
            pairs={draft.body.urlencoded}
            onChange={(urlencoded) => setBody({ urlencoded })}
            addLabel={t('httpClient.addField')}
            emptyTitle={t('httpClient.noFieldsTitle')}
            emptyDescription={t('httpClient.noFieldsDescription')}
          />
        ) : null}

        {draft.body.mode === 'form-data' ? (
          <FormDataEditor
            fields={formDataFields}
            onChange={(formData) => setBody({ formData })}
            onFileChosen={(fieldId, file) => {
              fileMapRef.current.set(fieldId, file)
            }}
          />
        ) : null}

        {draft.body.mode === 'binary' ? (
          <TrustedFileTemplateField
            value={draft.body.binaryTemplate ?? ''}
            onChange={(binaryTemplate) => setBody({ binaryTemplate })}
            placeholder="{{$files.alias/path}}"
          />
        ) : null}
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 text-xs"
        onClick={() => {
          flushNow()
          openHttpClientTab(draftToHttpSeed(draftRef.current))
        }}
      >
        <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
        {t('flows.openInHttpClient')}
      </Button>
    </div>
  )
}
