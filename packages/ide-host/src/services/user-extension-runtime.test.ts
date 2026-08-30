import { describe, expect, it } from 'bun:test'
import { evaluateExtensionMain, rewritePeerDynamicImports } from './user-extension-runtime'

describe('evaluateExtensionMain', () => {
  it('loads activate from CommonJS source', async () => {
    const source = `
      exports.activate = async function activate() { return 42 }
      exports.deactivate = function deactivate() {}
    `
    const mod = evaluateExtensionMain(source)
    expect(typeof mod.activate).toBe('function')
    expect(typeof mod.deactivate).toBe('function')
    await expect(mod.activate({} as never)).resolves.toBe(42)
  })

  it('rejects modules without activate', () => {
    expect(() => evaluateExtensionMain('exports.hello = 1')).toThrow(/activate/)
  })

  it('rewrites peer dynamic import to require', async () => {
    const source = `
      exports.activate = async function activate() {
        const host = await import("@4d/ide-host")
        return !!host.configurationStore
      }
    `
    const mod = evaluateExtensionMain(source)
    await expect(mod.activate({} as never)).resolves.toBe(true)
  })

  it('exposes useNativeBridge on the ide-host peer', async () => {
    const source = `
      exports.activate = async function activate() {
        const host = require("@4d/ide-host")
        return typeof host.useNativeBridge === "function"
      }
    `
    const mod = evaluateExtensionMain(source)
    await expect(mod.activate({} as never)).resolves.toBe(true)
  })

  it('exposes translateExtensionMessage on the ide-host peer', async () => {
    const source = `
      exports.activate = async function activate() {
        const host = require("@4d/ide-host")
        return typeof host.translateExtensionMessage === "function"
      }
    `
    const mod = evaluateExtensionMain(source)
    await expect(mod.activate({} as never)).resolves.toBe(true)
  })
})

describe('rewritePeerDynamicImports', () => {
  it('rewrites known peers only', () => {
    expect(rewritePeerDynamicImports(`await import("@4d/ide-host")`)).toBe(
      `await Promise.resolve(require("@4d/ide-host"))`
    )
    expect(rewritePeerDynamicImports(`await import("./local.js")`)).toBe(
      `await import("./local.js")`
    )
  })
})
