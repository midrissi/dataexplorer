import * as readline from 'node:readline'

export type PromptOptions = {
  /** Pre-answered values (non-interactive / tests). */
  answers?: Record<string, string>
}

function createInterface(): readline.Interface {
  return readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
}

async function askRaw(rl: readline.Interface, question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer))
  })
}

/**
 * Interactive line prompts. When `answers[key]` is set, returns it without asking.
 */
export async function createPrompter(options: PromptOptions = {}) {
  const answers = options.answers ?? {}
  const interactive = process.stdin.isTTY === true && Object.keys(answers).length === 0
  const rl = interactive ? createInterface() : null

  async function prompt(key: string, label: string, defaultValue = ''): Promise<string> {
    if (key in answers) return answers[key] ?? defaultValue
    if (!rl) return defaultValue
    const suffix = defaultValue ? ` ${dim(`(${defaultValue})`)}` : ''
    const raw = await askRaw(rl, `${label}${suffix}: `)
    const trimmed = raw.trim()
    return trimmed || defaultValue
  }

  async function confirm(key: string, label: string, defaultYes = true): Promise<boolean> {
    if (key in answers) {
      const v = (answers[key] ?? '').trim().toLowerCase()
      if (['y', 'yes', 'true', '1'].includes(v)) return true
      if (['n', 'no', 'false', '0'].includes(v)) return false
      return defaultYes
    }
    if (!rl) return defaultYes
    const hint = defaultYes ? 'Y/n' : 'y/N'
    const raw = await askRaw(rl, `${label} ${dim(`(${hint})`)}: `)
    const trimmed = raw.trim().toLowerCase()
    if (!trimmed) return defaultYes
    return trimmed === 'y' || trimmed === 'yes'
  }

  async function choose(
    key: string,
    label: string,
    choices: Array<{ value: string; label: string }>,
    defaultValue: string
  ): Promise<string> {
    if (key in answers) {
      const v = answers[key] ?? defaultValue
      if (choices.some((c) => c.value === v)) return v
      return defaultValue
    }
    if (!rl) return defaultValue
    console.log(label)
    for (const [i, choice] of choices.entries()) {
      const mark = choice.value === defaultValue ? '•' : ' '
      console.log(`  ${mark} ${i + 1}) ${choice.label}`)
    }
    const raw = await askRaw(
      rl,
      `  Choose ${dim(`(1–${choices.length}, default ${defaultValue})`)}: `
    )
    const trimmed = raw.trim()
    if (!trimmed) return defaultValue
    const asNum = Number.parseInt(trimmed, 10)
    if (Number.isFinite(asNum) && asNum >= 1 && asNum <= choices.length) {
      return choices[asNum - 1]?.value ?? defaultValue
    }
    if (choices.some((c) => c.value === trimmed)) return trimmed
    return defaultValue
  }

  function close(): void {
    rl?.close()
  }

  return { prompt, confirm, choose, close, interactive }
}

function dim(text: string): string {
  return `\x1b[2m${text}\x1b[0m`
}
