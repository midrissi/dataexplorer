import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@4d/ui'
import { Check, Copy } from 'lucide-react'
import { type MouseEvent, useState } from 'react'
import { useTranslation } from '~/i18n'
import {
  formatJsonTreeJsPath,
  formatJsonTreeXPath,
  type JsonTreePathSegment,
} from '~/lib/json-tree-path'
import { isMobileShell } from '~/lib/platform'

function copyText(value: unknown): string {
  try {
    return typeof value === 'string' ? value : (JSON.stringify(value, null, 2) ?? String(value))
  } catch {
    return String(value)
  }
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Copy value and (when a path exists) JS / XPath location of a JSON tree row. */
export function ObjectTreeCopyMenu({
  value,
  path,
}: {
  value: unknown
  path: readonly JsonTreePathSegment[]
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()
  const [copied, setCopied] = useState(false)
  const jsPath = formatJsonTreeJsPath(path)
  const xpath = formatJsonTreeXPath(path)
  const hasPath = jsPath.length > 0

  const markCopied = () => {
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1200)
  }

  const stopToggle = (event: MouseEvent) => {
    event.stopPropagation()
  }

  const idle = t('console.copyValue')
  const label = copied ? t('console.copied') : idle

  const triggerClassName = cn(
    'shrink-0 text-muted-foreground hover:bg-muted hover:text-foreground',
    mobile ? 'h-8 w-8' : 'h-4 w-4 opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100'
  )

  const trigger = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={triggerClassName}
      aria-label={label}
      title={label}
      onClick={(event) => {
        stopToggle(event)
        if (!hasPath) {
          void writeClipboard(copyText(value)).then((ok) => {
            if (ok) markCopied()
          })
        }
      }}
      onPointerDown={stopToggle}
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-500" aria-hidden />
      ) : (
        <Copy className="h-3 w-3" aria-hidden />
      )}
    </Button>
  )

  if (!hasPath) return trigger

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="min-w-48"
        onClick={stopToggle}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <DropdownMenuItem
          onSelect={() => {
            void writeClipboard(copyText(value)).then((ok) => {
              if (ok) markCopied()
            })
          }}
        >
          {t('console.copyValue')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => {
            void writeClipboard(jsPath).then((ok) => {
              if (ok) markCopied()
            })
          }}
        >
          {t('console.copyAsJsPath')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            void writeClipboard(xpath).then((ok) => {
              if (ok) markCopied()
            })
          }}
        >
          {t('console.copyAsXPath')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
