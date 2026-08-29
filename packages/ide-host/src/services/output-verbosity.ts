import { configurationStore } from './configuration-store'

/** Standard verbosity levels for extension output channels. */
export type OutputVerbosity = 'off' | 'info' | 'verbose' | 'trace'

export const OUTPUT_VERBOSITY_LEVELS: OutputVerbosity[] = ['off', 'info', 'verbose', 'trace']

export const OUTPUT_VERBOSITY_LABELS: Record<OutputVerbosity, string> = {
  off: 'Off',
  info: 'Info',
  verbose: 'Verbose',
  trace: 'Trace',
}

export const OUTPUT_VERBOSITY_DESCRIPTIONS: Record<OutputVerbosity, string> = {
  off: 'No output',
  info: 'High-level events and errors',
  verbose: 'Every command / message with expandable details',
  trace: 'Full traffic including raw payloads',
}

export const OUTPUT_VERBOSITY_PROPERTY = 'outputVerbosity'

export function outputVerbosityKey(extensionId: string): string {
  return `${extensionId}.${OUTPUT_VERBOSITY_PROPERTY}`
}

export function getOutputVerbosity(extensionId: string): OutputVerbosity {
  const value = configurationStore.get<string>(outputVerbosityKey(extensionId))
  if (value && OUTPUT_VERBOSITY_LEVELS.includes(value as OutputVerbosity)) {
    return value as OutputVerbosity
  }
  return 'info'
}

export function shouldLogOutput(extensionId: string, level: 'event' | 'rpc' | 'raw'): boolean {
  const verbosity = getOutputVerbosity(extensionId)
  if (verbosity === 'off') return false
  if (level === 'event') return true
  if (level === 'rpc') return verbosity === 'verbose' || verbosity === 'trace'
  return verbosity === 'trace'
}
