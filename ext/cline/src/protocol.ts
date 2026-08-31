/** Shared WebSocket protocol between webview and Cline sidecar. */

export type AgentMode = 'act' | 'plan' | 'yolo' | 'zen'

export type SidecarClientMessage =
  | {
      type: 'hello'
      workspaceRoot: string
      provider: string
      model: string
      apiKey: string
      mode: AgentMode
    }
  | { type: 'chat'; prompt: string; mode: AgentMode }
  | { type: 'abort' }
  | { type: 'approval'; requestId: string; approved: boolean; acceptedPaths?: string[] }
  | {
      type: 'commitMessage'
      requestId: string
      stagedDiff: string
      staged: Array<{ path: string; status: string }>
      currentMessage: string
    }
  | {
      type: 'toolResult'
      requestId: string
      ok: boolean
      result?: unknown
      error?: string
    }

export type SidecarServerMessage =
  | { type: 'ready'; port: number }
  | { type: 'status'; text: string }
  | { type: 'assistantDelta'; text: string }
  | { type: 'assistantDone'; text: string }
  | { type: 'error'; message: string }
  | {
      type: 'approvalNeeded'
      requestId: string
      toolName: string
      summary: string
      files?: Array<{ path: string; original?: string; proposed: string }>
    }
  | { type: 'commitMessageResult'; requestId: string; message?: string; error?: string }
  | {
      type: 'hostTool'
      requestId: string
      name: string
      args: Record<string, unknown>
    }
  | { type: 'runCommandMirror'; command: string }
