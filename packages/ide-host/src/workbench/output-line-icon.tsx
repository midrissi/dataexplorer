import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  CircleAlert,
  Radio,
} from 'lucide-react'
import type { OutputLineKind } from '../services/output-channel-service'

export function OutputLineIcon({ kind }: { kind: OutputLineKind }) {
  switch (kind) {
    case 'error':
      return <CircleAlert className="size-2.5 text-destructive" aria-hidden />
    case 'warn':
      return <AlertCircle className="size-2.5 text-amber-500" aria-hidden />
    case 'out':
      return <ArrowUpRight className="size-2.5 text-sky-500" aria-hidden />
    case 'in':
      return <ArrowDownLeft className="size-2.5 text-emerald-600" aria-hidden />
    case 'raw':
      return <Radio className="size-2.5 text-violet-500" aria-hidden />
    case 'event':
      return <ChevronRight className="size-2.5 text-muted-foreground" aria-hidden />
    default:
      return <ChevronRight className="size-2.5 text-muted-foreground" aria-hidden />
  }
}
