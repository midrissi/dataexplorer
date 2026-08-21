import { LlmNotConfiguredError, requestLlmCompletion } from '@4djs/assistant/core'
import { Bot } from 'lucide-react'
import {
  CLOUD_LLM_OFFLINE_ERROR,
  isAssistantLlmConfigured,
  isCloudLlmOffline,
} from '~/lib/assistant-llm-configured'
import { wrapSingleOutput } from '../ports'
import type { AiConfig } from '../types'
import { asConfig, asString, truncateSummary, tryParseJson } from './helpers'
import { standardInOutPorts } from './registry'
import type { FlowBlockDefinition } from './types'

export const aiBlock: FlowBlockDefinition = {
  type: 'ai',
  category: 'ai',
  clientOnly: true,
  defaultConfig: () => ({
    systemPrompt: 'You are a helpful assistant. Reply with plain text or JSON when asked.',
    prompt: '{{inputs.in}}',
    model: '',
  }),
  defaultPorts: standardInOutPorts,
  icon: Bot,
  accent: {
    bar: 'bg-fuchsia-500',
    chip: 'border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-400',
  },
  labelKey: 'flows.nodes.ai.label',
  useCaseKey: 'flows.nodes.ai.useCase',
  docKey: 'flows.nodes.ai.doc',
  summary: (config) => truncateSummary(asString(config.prompt)),
  configEntries: (config) => {
    const entries: Array<{ key: string; value: string }> = []
    const prompt = asString(config.prompt).trim()
    const model = asString(config.model).trim()
    if (prompt) entries.push({ key: 'prompt', value: prompt })
    if (model) entries.push({ key: 'model', value: model })
    return entries
  },
  execute: async (node, ctx) => {
    if (!isAssistantLlmConfigured()) {
      throw new LlmNotConfiguredError('Configure an LLM provider in Settings to run AI blocks.')
    }
    if (isCloudLlmOffline()) {
      throw new Error(CLOUD_LLM_OFFLINE_ERROR)
    }

    const cfg = asConfig<AiConfig>(node)
    const systemPrompt = ctx.resolveStr(cfg.systemPrompt ?? '').trim()
    let userMessage = ctx.resolveStr(cfg.prompt ?? '').trim()
    if (!userMessage && ctx.ports.inputs.in !== undefined) {
      userMessage =
        typeof ctx.ports.inputs.in === 'string'
          ? ctx.ports.inputs.in
          : JSON.stringify(ctx.ports.inputs.in)
    }
    if (!userMessage) {
      throw new Error('AI block prompt is empty')
    }

    const model = cfg.model?.trim() || undefined
    const completion = await requestLlmCompletion({
      messages: [{ role: 'user', content: userMessage }],
      systemPrompt: systemPrompt || undefined,
      model,
    })

    const text = (completion.content ?? '').trim()
    const value = tryParseJson(text)
    return {
      kind: 'output',
      result: wrapSingleOutput(node, value === '' ? text : value, ctx.ports),
    }
  },
}
