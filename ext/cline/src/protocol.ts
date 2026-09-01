/** Shared WebSocket protocol between webview and Cline sidecar. */

export type AgentMode = 'act' | 'plan' | 'yolo' | 'zen'

export type ChatAttachment = {
  path: string
  /** Optional pre-read text or image data URL (size-capped by the host). */
  content?: string
  mimeType?: string
}

export type ChatHistoryTurn = {
  role: 'user' | 'assistant' | 'tool'
  text: string
}

export type SidecarClientMessage =
  | {
      type: 'hello'
      workspaceRoot: string
      provider: string
      model: string
      apiKey: string
      mode: AgentMode
    }
  | {
      type: 'chat'
      sessionId: string
      prompt: string
      mode: AgentMode
      attachments?: ChatAttachment[]
      /** Prior turns in this UI session (excludes the current prompt). */
      history?: ChatHistoryTurn[]
    }
  | { type: 'abort'; sessionId?: string }
  | { type: 'approval'; requestId: string; approved: boolean; acceptedPaths?: string[] }
  | {
      type: 'choice'
      requestId: string
      selected: string[]
    }
  | {
      type: 'commitMessage'
      requestId: string
      stagedDiff: string
      staged: Array<{ path: string; status: string }>
      currentMessage: string
    }
  | {
      type: 'generateTitle'
      requestId: string
      prompt: string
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
  | { type: 'status'; text: string; sessionId?: string }
  | { type: 'thinkingDelta'; text: string; sessionId?: string }
  | { type: 'thinkingDone'; sessionId?: string }
  | {
      type: 'toolCall'
      callId: string
      name: string
      summary: string
      input?: string
      sessionId?: string
    }
  | {
      type: 'toolResult'
      callId: string
      name: string
      summary: string
      output?: string
      error?: string
      sessionId?: string
    }
  | { type: 'assistantDelta'; text: string; sessionId?: string }
  | { type: 'assistantDone'; text: string; sessionId?: string }
  | { type: 'error'; message: string; sessionId?: string }
  | {
      type: 'approvalNeeded'
      requestId: string
      toolName: string
      summary: string
      sessionId?: string
      files?: Array<{ path: string; original?: string; proposed: string }>
      validation?: Array<{
        path: string
        ok: boolean
        issues: Array<{
          message: string
          severity?: 'error' | 'warning' | 'info'
          line?: number
          column?: number
        }>
      }>
    }
  | {
      type: 'choiceNeeded'
      requestId: string
      question: string
      options: string[]
      allowMultiple?: boolean
      sessionId?: string
    }
  | { type: 'commitMessageResult'; requestId: string; message?: string; error?: string }
  | { type: 'titleResult'; requestId: string; title?: string; error?: string }
  | {
      type: 'hostTool'
      requestId: string
      name: string
      args: Record<string, unknown>
    }
  | { type: 'runCommandMirror'; command: string }
