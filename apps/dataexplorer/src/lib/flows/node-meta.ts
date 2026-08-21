import { HelpCircle, type LucideIcon } from 'lucide-react'
import './blocks'
import { getFlowBlock } from './blocks/registry'
import type { FlowBlockAccent } from './blocks/types'
import type { BuiltinFlowNodeType, FlowNodeType } from './types'

const FALLBACK_ACCENT: FlowBlockAccent = {
  bar: 'bg-muted-foreground',
  chip: 'border-border bg-muted/40 text-muted-foreground',
}

export function getFlowNodeIcon(type: string): LucideIcon {
  return getFlowBlock(type)?.icon ?? HelpCircle
}

export function getFlowNodeAccent(type: string): FlowBlockAccent {
  return getFlowBlock(type)?.accent ?? FALLBACK_ACCENT
}

export function flowNodeTypeLabelKey(type: FlowNodeType): string {
  const def = getFlowBlock(type)
  if (def) return def.labelKey
  if (type === 'manual') return 'flows.nodes.manual.label'
  return `flows.nodes.${type}.label`
}

/** @deprecated Prefer getFlowNodeIcon — kept for call sites that index by type. */
export const FLOW_NODE_ICONS: Record<string, LucideIcon> = new Proxy(
  {} as Record<string, LucideIcon>,
  {
    get(_target, prop: string | symbol) {
      if (typeof prop !== 'string') return HelpCircle
      return getFlowNodeIcon(prop)
    },
  }
)

/** @deprecated Prefer getFlowNodeAccent. */
export const FLOW_NODE_ACCENT: Record<string, FlowBlockAccent> = new Proxy(
  {} as Record<string, FlowBlockAccent>,
  {
    get(_target, prop: string | symbol) {
      if (typeof prop !== 'string') return FALLBACK_ACCENT
      return getFlowNodeAccent(prop)
    },
  }
)

/** Typed accessor for known builtins (tests / static maps). */
export function builtinFlowNodeIcon(type: BuiltinFlowNodeType): LucideIcon {
  return getFlowNodeIcon(type)
}
