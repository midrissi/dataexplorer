import { describe, expect, it } from 'bun:test'
import { hasVisibleTerminalText } from './terminal-xterm-host'

describe('hasVisibleTerminalText', () => {
  it('rejects OSC title / zsh percent-only junk', () => {
    const junk =
      '\x1b[1m\x1b[7m%\x1b[27m\x1b[1m\x1b[0m                                                                               \r \r\x1b]2;simo@host:~/EmpComp\x07'
    expect(hasVisibleTerminalText(junk)).toBe(false)
  })

  it('accepts an oh-my-zsh style prompt', () => {
    const prompt =
      '\x1b[32;1m➜  \x1b[36mEmpComp\x1b[0m \x1b[34;1mgit:(\x1b[31mmain\x1b[34m) \x1b[33m✗\x1b[0m '
    expect(hasVisibleTerminalText(prompt)).toBe(true)
  })
})
