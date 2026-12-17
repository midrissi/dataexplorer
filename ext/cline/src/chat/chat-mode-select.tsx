import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@4d/ui'
import {
  Check,
  ChevronDown,
  Infinity as InfinityIcon,
  ListTodo,
  Rocket,
  Sparkles,
  Zap,
} from 'lucide-react'
import type { AgentMode } from '../protocol'

const MODE_ICONS: Record<AgentMode, typeof Zap> = {
  act: Zap,
  plan: ListTodo,
  yolo: Rocket,
  zen: Sparkles,
}

export type ModeOption = {
  value: AgentMode
  label: string
  description: string
}

export function ChatModeSelect({
  mode,
  modes,
  modeLabel,
  onModeChange,
}: {
  mode: AgentMode
  modes: ModeOption[]
  modeLabel: string
  onModeChange: (mode: AgentMode) => void
}) {
  const current = modes.find((item) => item.value === mode) ?? modes[0]
  const CurrentIcon = current ? MODE_ICONS[current.value] : Zap

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-muted-foreground h-7 gap-1 px-1.5 text-[11px]"
          aria-label={modeLabel}
        >
          <CurrentIcon className="size-3.5 shrink-0" aria-hidden />
          <span className="max-w-[4.5rem] truncate">{current?.label ?? mode}</span>
          <ChevronDown className="size-3 shrink-0 opacity-60" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[10.5rem] p-1" sideOffset={4}>
        {modes.map((item) => {
          const Icon = MODE_ICONS[item.value] ?? InfinityIcon
          const selected = item.value === mode
          return (
            <Tooltip key={item.value} delayDuration={200}>
              <TooltipTrigger asChild>
                <DropdownMenuItem
                  className={cn('cursor-pointer gap-2 text-[11px]', selected && 'bg-accent')}
                  onSelect={() => onModeChange(item.value)}
                >
                  <Icon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                  <span className="flex-1">{item.label}</span>
                  {selected ? <Check className="size-3.5 shrink-0" aria-hidden /> : null}
                </DropdownMenuItem>
              </TooltipTrigger>
              <TooltipContent side="left" sideOffset={10} className="max-w-[14rem] text-[11px]">
                {item.description}
              </TooltipContent>
            </Tooltip>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
