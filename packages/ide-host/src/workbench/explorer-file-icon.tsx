import { cn } from '@4d/ui'
import {
  Braces,
  Database,
  File,
  FileBox,
  FileCode,
  FileSpreadsheet,
  FileText,
  Filter,
  Folder,
  FolderTree,
  FunctionSquare,
  Globe,
  Image,
  Kanban,
  LayoutTemplate,
  Lightbulb,
  List,
  type LucideIcon,
  Menu,
  Package,
  Route,
  Settings,
  Shield,
  Sparkles,
  StickyNote,
  Table,
  Zap,
} from 'lucide-react'
import { fileIconRegistry } from '../services/file-icon-registry'

const EXPLORER_ICONS: Record<string, LucideIcon> = {
  file: File,
  folder: Folder,
  braces: Braces,
  'function-square': FunctionSquare,
  shield: Shield,
  globe: Globe,
  route: Route,
  database: Database,
  'folder-tree': FolderTree,
  menu: Menu,
  package: Package,
  settings: Settings,
  list: List,
  filter: Filter,
  lightbulb: Lightbulb,
  sparkles: Sparkles,
  'layout-template': LayoutTemplate,
  table: Table,
  zap: Zap,
  'file-code': FileCode,
  'file-box': FileBox,
  kanban: Kanban,
  'sticky-note': StickyNote,
  image: Image,
  'file-text': FileText,
  sheet: FileSpreadsheet,
}

export function resolveExplorerIconComponent(iconId: string): LucideIcon {
  return EXPLORER_ICONS[iconId] ?? File
}

export function ExplorerFileIcon({
  relativePath,
  kind,
  className,
}: {
  relativePath: string
  kind: 'file' | 'directory'
  className?: string
}) {
  const match = fileIconRegistry.resolve(relativePath, kind)
  const DefaultIcon = kind === 'directory' ? Folder : File
  const Icon = match ? resolveExplorerIconComponent(match.icon) : DefaultIcon
  const colorClass =
    match?.color ?? (kind === 'directory' ? 'text-primary' : 'text-muted-foreground')

  return <Icon className={cn('size-3 shrink-0', colorClass, className)} aria-hidden />
}
