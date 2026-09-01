/**
 * Static import of @cline/sdk so `bun build --compile` embeds it in the sidecar.
 * Dynamic `import('@cline/sdk')` is left external and fails at runtime inside the binary.
 */
import * as clineSdk from '@cline/sdk'

export { clineSdk }

export type ClineSdkModule = typeof clineSdk

export function getClineCore(): {
  create: (opts: unknown) => Promise<unknown>
} | null {
  const ClineCore = (clineSdk as { ClineCore?: { create: (opts: unknown) => Promise<unknown> } })
    .ClineCore
  return ClineCore?.create ? ClineCore : null
}

export function getCreateDefaultTools():
  | ((options: Record<string, unknown>) => unknown[])
  | undefined {
  return (clineSdk as { createDefaultTools?: (options: Record<string, unknown>) => unknown[] })
    .createDefaultTools
}

export function getCreateUserInstructionConfigService():
  | ((options?: {
      skills?: { directories?: ReadonlyArray<string> }
      rules?: { directories?: ReadonlyArray<string> }
    }) => {
      start: () => Promise<void>
      stop: () => void
    })
  | undefined {
  return (
    clineSdk as {
      createUserInstructionConfigService?: (options?: {
        skills?: { directories?: ReadonlyArray<string> }
        rules?: { directories?: ReadonlyArray<string> }
      }) => {
        start: () => Promise<void>
        stop: () => void
      }
    }
  ).createUserInstructionConfigService
}
