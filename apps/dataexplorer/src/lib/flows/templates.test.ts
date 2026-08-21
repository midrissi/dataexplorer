import { describe, expect, it } from 'bun:test'
import { resolveFlowTemplates } from './templates'

describe('resolveFlowTemplates', () => {
  it('preserves $faker and $this for later entity resolution', () => {
    const result = resolveFlowTemplates(
      [
        '{{$faker.person.firstName}}',
        '{{$this.firstname|lower}}.{{$this.lastname|lower}}@acme.qodlyrent.com',
        '{{$this.firstname | lower}}',
      ].join(' '),
      { env: {}, vars: {} }
    )
    expect(result.text).toContain('{{$faker.person.firstName}}')
    expect(result.text).toContain(
      '{{$this.firstname|lower}}.{{$this.lastname|lower}}@acme.qodlyrent.com'
    )
    expect(result.text).toContain('{{$this.firstname | lower}}')
    expect(result.unresolved).toEqual([])
  })

  it('still resolves flow vars and leaves unknown keys unresolved', () => {
    const result = resolveFlowTemplates('{{vars.customers}} {{missing}}', {
      vars: { customers: 25 },
    })
    expect(result.text).toBe('25 ')
    expect(result.unresolved).toEqual(['missing'])
  })
})
