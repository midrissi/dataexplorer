import type { RouteDecision, RouteInput, TaskClass } from './types'

const EXPLORE_RE =
  /\b(what is|where's|where is|where are|find|locate|search|list|show me|how many|which file|look for|explore)\b/i
const SUMMARIZE_RE = /\b(summarize|summary|explain|describe|overview|tl;?dr|what does .+ do)\b/i
const DEBUG_RE =
  /\b(debug|fix|bug|error|stack\s*trace|exception|crash|failing|broken|why (is|does|did)|regression)\b/i
const ARCHITECTURE_RE =
  /\b(architect|architecture|design|refactor|restructure|migrate|multi[- ]?file|across (the )?(codebase|project)|system design)\b/i
const SIMPLE_EDIT_RE =
  /\b(rename|add (a )?comment|typo|fix typo|update (the )?string|change (the )?label|bump version)\b/i
const COMPLEX_EDIT_RE =
  /\b(implement|rewrite|add (a )?(feature|endpoint|api)|create (a )?(module|class|handler)|wire up|integrate)\b/i

function countMentions(paths: string[] | undefined): number {
  return paths?.length ?? 0
}

function classifyTask(input: RouteInput): TaskClass {
  if (input.silent) return 'utility'

  const prompt = input.prompt.trim()
  const mentions = countMentions(input.mentionedPaths)
  const attachmentCount = input.attachments?.length ?? 0

  if (input.previousFailed || DEBUG_RE.test(prompt)) return 'debug'
  if (ARCHITECTURE_RE.test(prompt) || mentions >= 3) return 'architecture'
  if (COMPLEX_EDIT_RE.test(prompt) || (mentions >= 2 && attachmentCount >= 2)) {
    return 'complex_edit'
  }
  if (input.mode === 'plan' || EXPLORE_RE.test(prompt)) return 'explore'
  if (SUMMARIZE_RE.test(prompt)) return 'summarize'
  if (SIMPLE_EDIT_RE.test(prompt) || (mentions <= 1 && attachmentCount <= 1)) {
    if (SIMPLE_EDIT_RE.test(prompt) || mentions === 1 || attachmentCount === 1) {
      return 'simple_edit'
    }
  }
  if (EXPLORE_RE.test(prompt) || SUMMARIZE_RE.test(prompt)) {
    return EXPLORE_RE.test(prompt) ? 'explore' : 'summarize'
  }
  // Default: short prompts lean fast; long / act-mode edits lean strong.
  if (input.mode === 'act' || input.mode === 'yolo') {
    if (prompt.length > 400 || mentions >= 2) return 'complex_edit'
    return 'simple_edit'
  }
  return 'explore'
}

function roleForClass(taskClass: TaskClass): 'fast' | 'strong' {
  switch (taskClass) {
    case 'utility':
    case 'explore':
    case 'summarize':
    case 'simple_edit':
      return 'fast'
    case 'complex_edit':
    case 'debug':
    case 'architecture':
      return 'strong'
  }
}

/**
 * Heuristic model router. No extra LLM call — classifies from prompt signals.
 * Escalation to strong after a failed fast run is decided by the caller.
 */
export function routeModel(input: RouteInput): RouteDecision {
  const routing = input.routing ?? 'auto'

  if (routing === 'alwaysStrong') {
    return {
      role: 'strong',
      taskClass: input.silent ? 'utility' : classifyTask(input),
      reason: 'routing=alwaysStrong',
      allowEscalate: false,
    }
  }
  if (routing === 'alwaysFast') {
    return {
      role: 'fast',
      taskClass: input.silent ? 'utility' : classifyTask(input),
      reason: 'routing=alwaysFast',
      allowEscalate: false,
    }
  }
  if (routing === 'fixed') {
    return {
      role: 'strong',
      taskClass: input.silent ? 'utility' : classifyTask(input),
      reason: 'routing=fixed',
      allowEscalate: false,
    }
  }

  if (input.silent) {
    return {
      role: 'fast',
      taskClass: 'utility',
      reason: 'silent utility turn',
      allowEscalate: false,
    }
  }

  const taskClass = classifyTask(input)
  const role = roleForClass(taskClass)
  return {
    role,
    taskClass,
    reason: `taskClass=${taskClass}`,
    allowEscalate: role === 'fast',
  }
}

/** Finish reasons that warrant a one-shot strong-model escalation. */
export function shouldEscalate(finishReason: string | undefined, decision: RouteDecision): boolean {
  if (!decision.allowEscalate) return false
  if (!finishReason) return false
  return (
    finishReason === 'max_iterations' ||
    finishReason === 'mistake_limit' ||
    finishReason === 'error'
  )
}

/**
 * Provider responses that mean the routed model cannot be used (org gates,
 * missing model id, etc.). Callers should retry on the strong model.
 */
export function isModelAccessError(message: string | undefined | null): boolean {
  if (!message?.trim()) return false
  const m = message.toLowerCase()
  return (
    m.includes('organization must be verified') ||
    m.includes('must be verified to use the model') ||
    m.includes('does not have access to the model') ||
    m.includes('does not have access to model') ||
    m.includes('model_not_found') ||
    m.includes('invalid_model') ||
    m.includes('model is not available') ||
    (m.includes('model') && m.includes('not found'))
  )
}
