import { Button, cn, Input } from '@4d/ui'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { FlowPort } from '~/lib/flows/types'
import { isMobileShell } from '~/lib/platform'

function nextPortName(ports: FlowPort[], kind: 'input' | 'output'): string {
  const inStyle =
    kind === 'input' &&
    (ports.length === 0 || ports.every((p) => p.name === 'in' || /^in\d+$/.test(p.name)))
  if (inStyle) {
    let n = ports.length === 0 ? 1 : ports.length + 1
    let name = n === 1 ? 'in' : `in${n}`
    while (ports.some((p) => p.name === name)) {
      n += 1
      name = n === 1 ? 'in' : `in${n}`
    }
    return name
  }

  const outStyle =
    kind === 'output' &&
    (ports.length === 0 ||
      ports.every((p) => p.name === 'stdout' || p.name === 'out' || /^out\d+$/.test(p.name)))
  if (outStyle) {
    if (ports.length === 0) return 'stdout'
    let n = ports.length + 1
    let name = `out${n}`
    while (ports.some((p) => p.name === name)) {
      n += 1
      name = `out${n}`
    }
    return name
  }

  let n = ports.length
  let name = `port${n}`
  while (ports.some((p) => p.name === name)) {
    n += 1
    name = `port${n}`
  }
  return name
}

/** Compact port editor — no nested card chrome (lives inside a section). */
export function FlowInspectorPortList({
  label,
  ports,
  onChange,
  editable = true,
  kind = 'input',
}: {
  label: string
  ports: FlowPort[]
  onChange: (ports: FlowPort[]) => void
  /** When false, ports are listed read-only (no add / rename / remove). */
  editable?: boolean
  /** Naming convention for newly added ports. */
  kind?: 'input' | 'output'
}) {
  const { t } = useTranslation()
  const mobile = isMobileShell()

  const addPort = () => {
    onChange([...ports, { name: nextPortName(ports, kind) }])
  }

  return (
    <div className="space-y-1">
      <div className={cn('flex items-center gap-1.5', mobile ? 'min-h-9' : 'h-6')}>
        <span className="text-muted-foreground min-w-0 flex-1 text-[10px] font-medium tracking-wide uppercase">
          {label}
        </span>
        <span className="text-muted-foreground font-mono text-[10px] tabular-nums">
          {ports.length}
        </span>
        {editable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={cn(
              'text-muted-foreground gap-0.5',
              mobile ? 'min-h-8 px-2 text-xs' : 'h-5 px-1 text-[10px]'
            )}
            onClick={addPort}
          >
            <Plus className="h-3 w-3" />
            {t('flows.addPort')}
          </Button>
        ) : null}
      </div>
      {ports.length === 0 ? (
        <p className="text-muted-foreground py-1 text-[10px]">{t('flows.noPorts')}</p>
      ) : (
        <ul className="space-y-1">
          {ports.map((port, index) => (
            <li key={port.name} className={cn('flex items-center gap-1', mobile && 'min-h-11')}>
              <span className="text-muted-foreground/70 w-3.5 shrink-0 text-center font-mono text-[10px] tabular-nums">
                {index}
              </span>
              {editable ? (
                <>
                  <Input
                    className={cn(
                      'min-w-0 flex-1 font-mono',
                      mobile ? 'min-h-9 text-sm' : 'h-6 text-[11px]'
                    )}
                    value={port.name}
                    aria-label={t('flows.portName')}
                    onChange={(e) => {
                      const name = e.target.value.trim()
                      onChange(ports.map((p, i) => (i === index ? { ...p, name } : p)))
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      'text-muted-foreground shrink-0',
                      'hover:bg-destructive/10 hover:text-destructive',
                      mobile ? 'h-9 w-9' : 'h-6 w-6'
                    )}
                    aria-label={t('flows.removePort')}
                    onClick={() => onChange(ports.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </>
              ) : (
                <span className="text-foreground min-w-0 flex-1 truncate font-mono text-[11px]">
                  {port.name}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
