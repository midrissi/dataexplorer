import { describe, expect, it } from 'bun:test'
import { Window } from 'happy-dom'
import { act, createElement, useState } from 'react'
import { type Container, createRoot, type Root } from 'react-dom/client'
import { useTrustedFolderAliasDraft } from './useTrustedFolderAliasDraft'

function withDom<T>(run: (dom: Window) => T): T {
  const dom = new Window()
  const prev = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
  }
  ;(dom.window as Window & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.document,
    HTMLElement: dom.HTMLElement,
    IS_REACT_ACT_ENVIRONMENT: true,
  })
  try {
    return run(dom)
  } finally {
    Object.assign(globalThis, prev)
  }
}

describe('useTrustedFolderAliasDraft', () => {
  it('seeds from the folder name and keeps typed edits across folder-list re-reads', () => {
    withDom((dom) => {
      const container = dom.document.createElement('div')
      const root: Root = createRoot(container as unknown as Container)
      let latest = ''
      let typeAlias: ((value: string) => void) | undefined
      let bumpFolders: (() => void) | undefined

      function Probe() {
        const [, setTick] = useState(0)
        const [alias, setAlias] = useTrustedFolderAliasDraft(
          true,
          '/Users/simo/cars_transparent',
          []
        )
        latest = alias
        typeAlias = setAlias
        bumpFolders = () => setTick((n) => n + 1)
        return null
      }

      act(() => {
        root.render(createElement(Probe))
      })
      expect(latest).toBe('cars_transparent')

      act(() => {
        typeAlias?.('photos')
      })
      expect(latest).toBe('photos')

      act(() => {
        bumpFolders?.()
      })
      expect(latest).toBe('photos')

      act(() => {
        root.unmount()
      })
    })
  })

  it('re-seeds when the picked path changes', () => {
    withDom((dom) => {
      const container = dom.document.createElement('div')
      const root: Root = createRoot(container as unknown as Container)
      let latest = ''
      let setPath: ((value: string) => void) | undefined

      function Probe() {
        const [path, updatePath] = useState('/tmp/cars_transparent')
        const [alias] = useTrustedFolderAliasDraft(true, path, [])
        latest = alias
        setPath = updatePath
        return null
      }

      act(() => {
        root.render(createElement(Probe))
      })
      expect(latest).toBe('cars_transparent')

      act(() => {
        setPath?.('/tmp/invoices')
      })
      expect(latest).toBe('invoices')

      act(() => {
        root.unmount()
      })
    })
  })
})
