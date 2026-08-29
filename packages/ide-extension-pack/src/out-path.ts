import type { ExtensionManifest } from '@4d/ide-extension-api'
import Mustache from 'mustache'

/** Default `-o` when packing (Mustache: name + version). */
export const DEFAULT_PACK_OUT_PATH = '{{name}}_{{version}}.4dext'

/** Tokens available in `-o` Mustache templates. */
export type PackOutPathVars = {
  name: string
  version: string
  id: string
  displayName: string
}

/** Make a package name / id safe as a single path segment. */
export function sanitizePackFilenameToken(value: string): string {
  return value
    .replace(/^@/, '')
    .replaceAll('/', '-')
    .replaceAll(/[^\w.-]+/g, '_')
}

/**
 * Expand an `-o` path with Mustache (`{{name}}`, `{{version}}`, `{{id}}`, `{{displayName}}`).
 * Values are filename-sanitized; HTML escaping is disabled (paths are not HTML).
 */
export function expandPackOutPath(template: string, vars: PackOutPathVars): string {
  const view: PackOutPathVars = {
    name: sanitizePackFilenameToken(vars.name),
    version: sanitizePackFilenameToken(vars.version),
    id: sanitizePackFilenameToken(vars.id),
    displayName: sanitizePackFilenameToken(vars.displayName),
  }
  const previousEscape = Mustache.escape
  Mustache.escape = (value) => String(value ?? '')
  try {
    return Mustache.render(template, view)
  } finally {
    Mustache.escape = previousEscape
  }
}

/** Build pack vars from a resolved extension + optional package.json name. */
export function packOutPathVars(
  extension: Pick<ExtensionManifest, 'id' | 'displayName' | 'version'>,
  packageName?: string
): PackOutPathVars {
  return {
    name: packageName?.trim() || extension.id,
    version: extension.version?.trim() || '0.0.0',
    id: extension.id,
    displayName: extension.displayName,
  }
}
