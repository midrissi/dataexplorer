import type { SafetyLimits } from './types'

export type LoopDetectorOptions = {
  /** Identical tool name+args hash this many times → loop. */
  maxRepeats: number
}

export const DEFAULT_LOOP_DETECTOR: LoopDetectorOptions = {
  maxRepeats: 3,
}

function hashAction(name: string, argsKey: string): string {
  return `${name}::${argsKey}`
}

/**
 * Tracks repeated identical tool calls to stop runaway agent loops.
 */
export class LoopDetector {
  private readonly counts = new Map<string, number>()
  private readonly maxRepeats: number

  constructor(options: LoopDetectorOptions = DEFAULT_LOOP_DETECTOR) {
    this.maxRepeats = options.maxRepeats
  }

  reset(): void {
    this.counts.clear()
  }

  /**
   * Record a tool invocation. Returns true when the action should be blocked.
   */
  record(toolName: string, argsKey: string): { blocked: boolean; count: number } {
    const key = hashAction(toolName, argsKey)
    const count = (this.counts.get(key) ?? 0) + 1
    this.counts.set(key, count)
    return { blocked: count > this.maxRepeats, count }
  }
}

export type TurnGuardState = {
  iterations: number
  mistakes: number
  toolCalls: number
}

/**
 * Sidecar-side guardrails that mirror / reinforce Cline execution limits.
 */
export class TurnGuard {
  private state: TurnGuardState = { iterations: 0, mistakes: 0, toolCalls: 0 }
  private readonly limits: SafetyLimits
  private readonly loops: LoopDetector

  constructor(limits: SafetyLimits, loopOptions?: LoopDetectorOptions) {
    this.limits = limits
    this.loops = new LoopDetector(
      limits.loopDetection
        ? (loopOptions ?? DEFAULT_LOOP_DETECTOR)
        : { maxRepeats: Number.MAX_SAFE_INTEGER }
    )
  }

  reset(): void {
    this.state = { iterations: 0, mistakes: 0, toolCalls: 0 }
    this.loops.reset()
  }

  getState(): TurnGuardState {
    return { ...this.state }
  }

  beginIteration(): { ok: boolean; reason?: string } {
    this.state.iterations += 1
    if (this.state.iterations > this.limits.maxIterations) {
      return { ok: false, reason: 'max_iterations' }
    }
    return { ok: true }
  }

  recordMistake(): { ok: boolean; reason?: string } {
    this.state.mistakes += 1
    if (this.state.mistakes > this.limits.maxConsecutiveMistakes) {
      return { ok: false, reason: 'mistake_limit' }
    }
    return { ok: true }
  }

  recordSuccess(): void {
    this.state.mistakes = 0
  }

  recordToolCall(toolName: string, argsKey: string): { ok: boolean; reason?: string } {
    this.state.toolCalls += 1
    if (!this.limits.loopDetection) return { ok: true }
    const result = this.loops.record(toolName, argsKey)
    if (result.blocked) {
      return { ok: false, reason: 'repeated_action' }
    }
    return { ok: true }
  }
}

/** Stable key for tool args used by the loop detector. */
export function toolArgsKey(input: unknown): string {
  if (input == null) return ''
  if (typeof input === 'string') return input.slice(0, 200)
  try {
    return JSON.stringify(input).slice(0, 400)
  } catch {
    return String(input).slice(0, 200)
  }
}
