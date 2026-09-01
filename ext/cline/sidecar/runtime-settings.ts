/**
 * Shared types for agent-runtime settings exchanged over the sidecar protocol.
 */

export type RoutingMode = 'auto' | 'alwaysStrong' | 'alwaysFast' | 'fixed'

export type AgentRuntimeClientSettings = {
  fastModel?: string
  routing?: RoutingMode
  compaction?: boolean
  showCost?: boolean
}
