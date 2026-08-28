import { useSyncExternalStore } from 'react'
import { useWorkbenchStore } from '../workbench/workbench-store'

const MAX_LINES = 8_000

export interface OutputChannelApi {
  readonly name: string
  append(value: string): void
  appendLine(value: string): void
  clear(): void
  show(): void
}

interface ChannelRecord {
  name: string
  lines: string[]
}

type OutputListener = () => void

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function timestamp(): string {
  return new Date().toISOString().slice(11, 23)
}

class OutputChannelService {
  private channels = new Map<string, ChannelRecord>()
  private channelApis = new Map<string, OutputChannelApi>()
  private listeners = new Set<OutputListener>()
  private revision = 0
  private activeChannelId: string | null = null

  subscribe = (listener: OutputListener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = () => this.revision

  private bump(): void {
    this.revision += 1
    for (const listener of this.listeners) listener()
  }

  getChannels(): ReadonlyMap<string, ChannelRecord> {
    return this.channels
  }

  getActiveChannelId(): string | null {
    return this.activeChannelId
  }

  setActiveChannel(id: string): void {
    if (!this.channels.has(id)) return
    this.activeChannelId = id
    this.bump()
  }

  createChannel(name: string, id = slugify(name)): OutputChannelApi {
    const existing = this.channelApis.get(id)
    if (existing) return existing

    if (!this.channels.has(id)) {
      this.channels.set(id, { name, lines: [] })
      if (!this.activeChannelId) this.activeChannelId = id
    }

    const api: OutputChannelApi = {
      name,
      append: (value) => this.append(id, value),
      appendLine: (value) => this.append(id, `${value}\n`),
      clear: () => this.clear(id),
      show: () => this.show(id),
    }
    this.channelApis.set(id, api)
    this.bump()
    return api
  }

  getChannel(id: string): OutputChannelApi | undefined {
    return this.channelApis.get(id)
  }

  private append(channelId: string, value: string): void {
    const channel = this.channels.get(channelId)
    if (!channel) return

    const normalized = value.replace(/\r\n/g, '\n')
    const parts = normalized.split('\n')
    const endsWithNewline = normalized.endsWith('\n')

    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index]
      const isLast = index === parts.length - 1
      if (part === '' && isLast && endsWithNewline) continue
      channel.lines.push(`[${timestamp()}] ${part}`)
    }

    if (channel.lines.length > MAX_LINES) {
      channel.lines.splice(0, channel.lines.length - MAX_LINES)
    }
    this.bump()
  }

  private clear(channelId: string): void {
    const channel = this.channels.get(channelId)
    if (!channel) return
    channel.lines = []
    this.bump()
  }

  private show(channelId: string): void {
    this.activeChannelId = channelId
    useWorkbenchStore.getState().setActivePanel('workbench.output')
    this.bump()
  }
}

export const outputChannelService = new OutputChannelService()

export function useOutputChannelState(): {
  channels: ReadonlyMap<string, ChannelRecord>
  activeChannelId: string | null
} {
  useSyncExternalStore(
    outputChannelService.subscribe,
    outputChannelService.getSnapshot,
    outputChannelService.getSnapshot,
  )
  return {
    channels: outputChannelService.getChannels(),
    activeChannelId: outputChannelService.getActiveChannelId(),
  }
}

/** Built-in channel for LSP JSON-RPC traffic and connection events. */
export const LSP_OUTPUT_CHANNEL_ID = '4d-lsp'

export function getLspOutputChannel(): OutputChannelApi {
  return outputChannelService.createChannel('4D Language Server', LSP_OUTPUT_CHANNEL_ID)
}

export function formatLspPayload(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (typeof parsed.method === 'string') {
      const id = parsed.id !== undefined ? ` id=${String(parsed.id)}` : ''
      return `${parsed.method}${id}`
    }
    if (parsed.id !== undefined && (parsed.result !== undefined || parsed.error !== undefined)) {
      if (parsed.error) return `response id=${String(parsed.id)} ERROR: ${JSON.stringify(parsed.error)}`
      return `response id=${String(parsed.id)} OK`
    }
    return JSON.stringify(parsed)
  } catch {
    return raw.length > 240 ? `${raw.slice(0, 240)}…` : raw
  }
}
