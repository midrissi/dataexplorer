import { AlertCircle, ChevronRight, CircleAlert, FileText, Globe2, Info } from 'lucide-react'
import type { ConsoleEntry } from '~/store/console'

export function LevelIcon({ entry }: { entry: ConsoleEntry }) {
  if (entry.level === 'error') return <CircleAlert className="text-destructive h-3.5 w-3.5" />
  if (entry.level === 'warn') return <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
  if (entry.level === 'info') return <Info className="h-3.5 w-3.5 text-blue-500" />
  if (entry.level === 'network') return <Globe2 className="h-3.5 w-3.5 text-cyan-600" />
  if (entry.level === 'file') return <FileText className="h-3.5 w-3.5 text-teal-600" />
  return <ChevronRight className="text-muted-foreground h-3.5 w-3.5" />
}
