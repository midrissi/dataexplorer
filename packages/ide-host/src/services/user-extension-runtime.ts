import type { ExtensionContext } from '@4d/ide-extension-api'
import * as ExtensionApi from '@4d/ide-extension-api'
import * as Ui from '@4d/ui'
import * as Lucide from 'lucide-react'
import * as React from 'react'
import * as JsxDevRuntime from 'react/jsx-dev-runtime'
import * as JsxRuntime from 'react/jsx-runtime'
import { useExtensionTranslation } from '../hooks/use-extension-translation'
import {
  useDocumentHistory,
  useEditorViewStateField,
  useSyncedEditorViewState,
} from '../hooks/use-synced-editor-view-state'
import { IdeNativeBridgeProvider, useNativeBridge } from '../providers/native-bridge-context'
import { ConfigurationForm } from '../workbench/configuration-form'
import { useWorkbenchStore } from '../workbench/workbench-store'
import { configurationStore } from './configuration-store'
import { translateExtensionMessage } from './extension-i18n'

export type UserExtensionModule = {
  activate: (ctx: ExtensionContext) => Promise<void>
  deactivate?: () => void
}

/** Peer surface exposed to packed extensions as `require('@4d/ide-host')`. */
const IdeHostPeer = {
  configurationStore,
  ConfigurationForm,
  useWorkbenchStore,
  useNativeBridge,
  IdeNativeBridgeProvider,
  useExtensionTranslation,
  useDocumentHistory,
  useSyncedEditorViewState,
  useEditorViewStateField,
  translateExtensionMessage,
}

const REQUIRE_MAP: Record<string, unknown> = {
  react: React,
  'react/jsx-runtime': JsxRuntime,
  'react/jsx-dev-runtime': JsxDevRuntime,
  '@4d/ide-extension-api': ExtensionApi,
  '@4d/ide-host': IdeHostPeer,
  '@4d/ui': Ui,
  'lucide-react': Lucide,
}

/**
 * Evaluate a packed CommonJS extension entry (`main` in `.4dext` files).
 * Only host-provided peer modules may be `require`d.
 *
 * Dynamic `import('…')` of peers is rewritten to `Promise.resolve(require('…'))`
 * so bare package names work outside Vite (browser native import cannot resolve them).
 */
export function evaluateExtensionMain(source: string): UserExtensionModule {
  const module = { exports: {} as Record<string, unknown> }
  const require = (id: string): unknown => {
    if (Object.hasOwn(REQUIRE_MAP, id)) return REQUIRE_MAP[id]
    throw new Error(`Extension cannot require "${id}" (not provided by the host)`)
  }

  const rewritten = rewritePeerDynamicImports(source)

  const runner = new Function(
    'exports',
    'module',
    'require',
    `${rewritten}\n;return module.exports;`
  ) as (exports: unknown, module: { exports: unknown }, require: (id: string) => unknown) => unknown

  const exported = runner(module.exports, module, require) as Record<string, unknown>
  const activate = exported.activate
  if (typeof activate !== 'function') {
    throw new Error('Extension main must export an activate() function')
  }

  return {
    activate: activate as UserExtensionModule['activate'],
    deactivate:
      typeof exported.deactivate === 'function'
        ? (exported.deactivate as UserExtensionModule['deactivate'])
        : undefined,
  }
}

/** Turn `import("@4d/…")` / `import('react')` into require-backed promises. */
export function rewritePeerDynamicImports(source: string): string {
  return source.replace(
    /\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g,
    (match, quote: string, id: string) => {
      if (!Object.hasOwn(REQUIRE_MAP, id)) return match
      return `Promise.resolve(require(${quote}${id}${quote}))`
    }
  )
}

export function loadUserExtensionMain(
  files: Record<string, string> | undefined,
  main: string | undefined
): UserExtensionModule | null {
  if (!main || !files?.[main]) return null
  return evaluateExtensionMain(files[main])
}
