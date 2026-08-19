import { describe, expect, it } from 'bun:test'
import { resolveEnvTemplates } from '~/lib/env/resolve'
import {
  PLAYGROUND_EXAMPLES,
  PLAYGROUND_THIS,
  PLAYGROUND_THIS_JSON,
} from './EnvTemplatePlaygroundExamples'

describe('playground examples', () => {
  it('resolves every example against the demo $this root', () => {
    for (const example of PLAYGROUND_EXAMPLES) {
      const result = resolveEnvTemplates(example.template, {}, { this: PLAYGROUND_THIS })
      expect(result.unresolved, example.id).toEqual([])
    }
  })

  it('unwraps leftover mustaches to a plain email', () => {
    const unwrap = PLAYGROUND_EXAMPLES.find((example) => example.id === 'unwrap')
    expect(unwrap).toBeDefined()
    const result = resolveEnvTemplates(unwrap?.template ?? '', {}, { this: PLAYGROUND_THIS })
    expect(result.text).toBe('test@example.com')
  })

  it('composes a kebab email from firstname and lastname', () => {
    const compose = PLAYGROUND_EXAMPLES.find((example) => example.id === 'compose')
    expect(compose).toBeDefined()
    const result = resolveEnvTemplates(compose?.template ?? '', {}, { this: PLAYGROUND_THIS })
    expect(result.text).toBe('grant.kihn@example.com')
  })

  it('serializes the demo $this bag for the inspector', () => {
    expect(PLAYGROUND_THIS_JSON).toContain('"wrappedEmail": "{{test@example.com}}"')
    expect(JSON.parse(PLAYGROUND_THIS_JSON)).toEqual(PLAYGROUND_THIS)
  })
})
