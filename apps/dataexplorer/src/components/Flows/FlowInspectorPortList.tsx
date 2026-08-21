import { Button, cn, Input } from '@4d/ui'
import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from '~/i18n'
import type { FlowPort } from '~/lib/flows/types'

/** Compact port editor — no nested card chrome (lives inside a section). */
export function FlowInspectorPortList({
  label,
  ports,
  onChange,
  editable = true,
}: {
  label: string
  ports: FlowPort[]
  onChange: (ports: FlowPort[]) => void
  /** When false, ports are listed read-only (no add / rename / remove). */
  editable?: boolean
}) {
  const { t } = useTranslation()

  const addPort = () => {
    let n = ports.length
    let name = `port${n}`
    while (ports.some((p) => p.name === name)) {
      n += 1
      name = `port${n}`
    }
    onChange([...ports, { name }])
  }

  return (
    <div className="space-y-1">
      <div className="flex h-6 items-center gap-1.5">
        <span className="min-w-0 flex-1 font-medium text-[10px] text-muted-foreground uppercase tracking-wide">
          {label}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
          {ports.length}
        </span>
        {editable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-5 gap-0.5 px-1 text-[10px] text-muted-foreground"
            onClick={addPort}
          >
            <Plus className="h-3 w-3" />
            {t('flows.addPort')}
          </Button>
        ) : null}
      </div>
      {ports.length === 0 ? (
        <p className="py-1 text-[10px] text-muted-foreground">{t('flows.noPorts')}</p>
      ) : (
        <ul className="space-y-1">
          {ports.map((port, index) => (
            <li key={port.name} className="flex items-center gap-1">
              <span className="w-3.5 shrink-0 text-center font-mono text-[10px] text-muted-foreground/70 tabular-nums">
                {index}
              </span>
              {editable ? (
                <>
                  <Input
                    className="h-6 min-w-0 flex-1 font-mono text-[11px]"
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
                      'h-6 w-6 shrink-0 text-muted-foreground',
                      'hover:bg-destructive/10 hover:text-destructive'
                    )}
                    aria-label={t('flows.removePort')}
                    onClick={() => onChange(ports.filter((_, i) => i !== index))}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </>
              ) : (
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground">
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
