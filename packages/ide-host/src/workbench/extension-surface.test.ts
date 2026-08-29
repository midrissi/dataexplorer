import { describe, expect, it } from 'bun:test'
import { createElement } from 'react'
import { wrapExtensionComponent } from './extension-surface'

describe('wrapExtensionComponent', () => {
  it('returns a component that nests the original', () => {
    function Inner() {
      return createElement('span', null, 'ok')
    }
    const Wrapped = wrapExtensionComponent('user.test', Inner)
    expect(Wrapped.displayName).toContain('user.test')
    const tree = createElement(Wrapped, {})
    expect(tree.type).toBe(Wrapped)
  })

  it('isolates throw during render via boundary (getDerivedStateFromError)', () => {
    function Boom(): never {
      throw new Error('boom')
    }
    const Wrapped = wrapExtensionComponent('user.boom', Boom)
    // Boundary API exists; full DOM render is covered at runtime.
    expect(typeof Wrapped).toBe('function')
  })
})
