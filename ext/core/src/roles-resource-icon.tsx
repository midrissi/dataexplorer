import { cn } from '@4d/ui'
import type { LucideIcon } from 'lucide-react'
import { Box, Columns3, Database, FunctionSquare, Layers, Table2 } from 'lucide-react'
import type { PermissionType } from './roles-document'

function iconForType(type: PermissionType): LucideIcon {
  switch (type) {
    case 'datastore':
      return Database
    case 'dataclass':
      return Table2
    case 'attribute':
      return Columns3
    case 'singleton':
      return Box
    case 'singletonMethod':
    case 'dsMethod':
    case 'dataclassMethod':
    case 'entityMethod':
    case 'entityselMethod':
    case 'method':
      return FunctionSquare
    default:
      return Layers
  }
}

function iconClass(type: PermissionType): string {
  switch (type) {
    case 'datastore':
      return 'text-sky-600 dark:text-sky-400'
    case 'dataclass':
      return 'text-primary'
    case 'attribute':
      return 'text-violet-600 dark:text-violet-400'
    case 'singleton':
      return 'text-amber-600 dark:text-amber-400'
    case 'singletonMethod':
    case 'dsMethod':
    case 'dataclassMethod':
    case 'entityMethod':
    case 'entityselMethod':
    case 'method':
      return 'text-emerald-600 dark:text-emerald-400'
    default:
      return 'text-muted-foreground'
  }
}

/** Icon for a permission resource type (datastore, dataclass, attr, function, …). */
export function RolesResourceIcon({
  type,
  className,
}: {
  type: PermissionType
  className?: string
}) {
  const Icon = iconForType(type)
  return <Icon className={cn('size-3.5 shrink-0', iconClass(type), className)} aria-hidden />
}
