import { describe, expect, mock, test } from 'bun:test'

mock.module('@4djs/assistant/core', () => ({
  LlmNotConfiguredError: class LlmNotConfiguredError extends Error {
    code = 'LLM_DISABLED'
  },
  requestLlmCompletion: async (input: { messages: Array<{ content: string }> }) => {
    expect(input.messages[0]?.content).toBe('Hello Mohamed')
    return {
      content: '{"ok":true}',
      toolCalls: [],
      model: 'test',
      usage: null,
    }
  },
}))

mock.module('~/lib/assistant-llm-configured', () => ({
  CLOUD_LLM_OFFLINE_ERROR: 'offline',
  isAssistantLlmConfigured: () => true,
  isCloudLlmOffline: () => false,
}))

const { aiBlock } = await import('./ai')

describe('ai block execute', () => {
  test('resolves templates and wraps JSON LLM text', async () => {
    expect(aiBlock.execute).toBeDefined()
    const result = await aiBlock.execute?.(
      {
        id: 'ai1',
        type: 'ai',
        position: { x: 0, y: 0 },
        data: {
          name: 'ai',
          inputs: [{ name: 'in' }],
          outputs: [{ name: 'stdout' }],
          config: { prompt: 'Hello {{vars.name}}', systemPrompt: 'sys' },
        },
      },
      {
        resolveStr: (s) => s.replace('{{vars.name}}', 'Mohamed'),
        evaluateBindings: () => ({}),
        host: {
          invokeIo: async (request) => {
            expect(request.kind).toBe('llm')
            expect(request.payload.userMessage).toBe('Hello Mohamed')
            return { id: '1', ok: true, result: '{"ok":true}' }
          },
          control: {
            waitIfPaused: async () => 'continue' as const,
            isStopRequested: () => false,
            shouldPauseAtBreakpoint: () => false,
            areBreakpointsActive: () => true,
            requestPause: () => {},
          },
        },
        vars: { name: 'Mohamed' },
        nodeOutputs: {},
        currentItem: undefined,
        currentIndex: 0,
        ports: { input: [], inputs: {} },
        log: () => {},
      }
    )
    expect(result?.kind).toBe('output')
    if (result?.kind === 'output') {
      expect(result.result.stdout).toEqual({ ok: true })
    }
  })
})
