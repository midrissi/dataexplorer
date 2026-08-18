import { TrustedFolderError } from './types'

export function trustedFolderErrorI18n(err: unknown): {
  key: string
  params?: Record<string, string>
} {
  if (!(err instanceof TrustedFolderError)) {
    return { key: 'trustedFolders.errorResolve' }
  }
  switch (err.code) {
    case 'unavailable':
      return { key: 'trustedFolders.errorUnavailable' }
    case 'outside-scope':
      return { key: 'trustedFolders.errorOutsideScope' }
    case 'missing-folder':
      return {
        key: 'trustedFolders.errorMissingFolder',
        params: { alias: extractAlias(err.message) },
      }
    case 'missing-file':
      return { key: 'trustedFolders.errorMissingFile' }
    case 'empty':
      return { key: 'trustedFolders.errorEmpty', params: { alias: extractAlias(err.message) } }
    case 'invalid-path':
      return { key: 'trustedFolders.errorInvalidPath' }
    case 'invalid-template':
    case 'invalid-alias':
      return { key: 'trustedFolders.errorInvalidTemplate' }
    default:
      return { key: 'trustedFolders.errorResolve' }
  }
}

function extractAlias(message: string): string {
  const quoted = /"([^"]+)"/.exec(message)
  return quoted?.[1] ?? ''
}
