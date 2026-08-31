import type { ExtensionManifest } from '@4d/ide-extension-api'
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  PasswordInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@4d/ui'
import { Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useIdeTranslation } from '../i18n/provider'
import { resolveExtensionText } from '../services/extension-i18n'
import type { InstallRequirement } from '../services/extension-install-requirements'

export type ExtensionInstallReviewResult = {
  confirmed: boolean
  /** Config values keyed by property name (not fully-qualified). */
  setupValues: Record<string, unknown>
  skipSetup: boolean
}

function requirementTitle(
  item: InstallRequirement,
  resolveExt: (value: string | undefined) => string,
  t: (key: string, params?: Record<string, string>) => string
): string {
  if (item.kind === 'environment') {
    return t(item.title, item.descriptionParams)
  }
  const title = resolveExt(item.title)
  if (item.kind === 'executable') return t('extensions.installReqExecutable', { name: title })
  if (item.kind === 'dependency') return t('extensions.installReqDependency', { name: title })
  if (item.kind === 'dependencyMissing') return t('extensions.installReqMissing', { name: title })
  return t('extensions.installReqSetup', { name: title })
}

export function ExtensionInstallReviewDialog({
  open,
  pkg,
  requirements,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean
  pkg: ExtensionManifest
  requirements: InstallRequirement[]
  busy: boolean
  error: string | null
  onCancel: () => void
  onConfirm: (result: Omit<ExtensionInstallReviewResult, 'confirmed'>) => void
}) {
  const { t, locale } = useIdeTranslation()
  const messages = pkg.messages
  const resolve = (value: string | undefined) =>
    resolveExtensionText(pkg.id, value, undefined, locale, messages)
  const displayName = resolve(pkg.displayName)
  const setupReqs = useMemo(
    () => requirements.filter((item) => item.kind === 'setup'),
    [requirements]
  )
  const [setupValues, setSetupValues] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {}
    for (const item of setupReqs) {
      if (item.configKey) initial[item.configKey] = item.defaultValue ?? ''
    }
    return initial
  })
  const blocked = requirements.some((item) => item.blocking)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onCancel()
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('extensions.installReviewTitle')}</DialogTitle>
          <DialogDescription>
            {t('extensions.installReviewDescription', {
              name: displayName,
              version: pkg.version ?? '0.0.0',
            })}
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-48 space-y-2 overflow-y-auto text-[11px]">
          {requirements.map((item) => (
            <li
              key={item.id}
              className="rounded border border-border/60 bg-muted/20 px-2 py-1.5"
            >
              <p className="font-medium text-foreground">
                {requirementTitle(item, resolve, t)}
              </p>
              {item.descriptionKey ? (
                <p className="mt-0.5 text-muted-foreground">
                  {t(item.descriptionKey, item.descriptionParams)}
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        {setupReqs.length > 0 ? (
          <div className="space-y-2">
            <p className="font-medium text-[11px] text-muted-foreground">
              {t('extensions.installSetupHeading')}
            </p>
            {setupReqs.map((item) => {
              if (!item.configKey) return null
              const value = setupValues[item.configKey]
              const label = resolve(item.title)
              const fieldId = `setup-${item.configKey}`
              if (item.configEnum && item.configEnum.length > 0) {
                return (
                  <div key={item.id} className="space-y-1">
                    <label className="text-[11px]" htmlFor={fieldId}>
                      {label}
                    </label>
                    <Select
                      value={String(value ?? '')}
                      onValueChange={(next) =>
                        setSetupValues((prev) => ({ ...prev, [item.configKey!]: next }))
                      }
                    >
                      <SelectTrigger id={fieldId} className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {item.configEnum.map((option, index) => (
                          <SelectItem key={String(option)} value={String(option)}>
                            {item.configEnumLabels?.[index]
                              ? resolve(item.configEnumLabels[index])
                              : String(option)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )
              }
              if (item.secret) {
                return (
                  <div key={item.id} className="space-y-1">
                    <label className="text-[11px]" htmlFor={fieldId}>
                      {label}
                    </label>
                    <PasswordInput
                      id={fieldId}
                      className="h-8 text-xs"
                      value={String(value ?? '')}
                      autoComplete="off"
                      showPasswordLabel={t('extensions.showSecret')}
                      hidePasswordLabel={t('extensions.hideSecret')}
                      onChange={(event) =>
                        setSetupValues((prev) => ({
                          ...prev,
                          [item.configKey!]: event.target.value,
                        }))
                      }
                    />
                  </div>
                )
              }
              return (
                <div key={item.id} className="space-y-1">
                  <label className="text-[11px]" htmlFor={fieldId}>
                    {label}
                  </label>
                  <Input
                    id={fieldId}
                    type={item.configType === 'number' ? 'number' : 'text'}
                    className="h-8 text-xs"
                    value={String(value ?? '')}
                    onChange={(event) =>
                      setSetupValues((prev) => ({
                        ...prev,
                        [item.configKey!]:
                          item.configType === 'number'
                            ? Number(event.target.value)
                            : event.target.value,
                      }))
                    }
                  />
                </div>
              )
            })}
          </div>
        ) : null}

        {error ? (
          <Alert variant="destructive" className="py-1.5">
            <AlertDescription className="text-[10px]">{error}</AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter className="gap-1.5 sm:gap-1.5">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={onCancel}>
            {t('explorer.cancel')}
          </Button>
          {setupReqs.length > 0 && !blocked ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => onConfirm({ setupValues: {}, skipSetup: true })}
            >
              {t('extensions.installSkipSetup')}
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            disabled={busy || blocked}
            onClick={() => onConfirm({ setupValues, skipSetup: false })}
          >
            {busy ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                {t('extensions.installing')}
              </span>
            ) : (
              t('extensions.installConfirm')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
