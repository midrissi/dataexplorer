import { useSyncExternalStore } from 'react'
import { useWorkbenchStore } from '../workbench/workbench-store'

const MAX_LINES = 8_000
const SELECTION_STORAGE_KEY = '4d-ide:output-selected-channels'

export type OutputLineKind = 'info' | 'event' | 'out' | 'in' | 'raw' | 'error' | 'warn'

export interface OutputLine {
  id: string
  timestamp: number
  text: string
  kind: OutputLineKind
  payload?: unknown
}

export interface OutputDisplayLine extends OutputLine {
  channelId: string
  channelName: string
}

export interface OutputChannelApi {
  readonly name: string
  append(value: string, kind?: OutputLineKind, payload?: unknown): void
  appendLine(value: string, kind?: OutputLineKind, payload?: unknown): void
  clear(): void
  show(): void
}

interface ChannelRecord {
  name: string
  lines: OutputLine[]
}

type OutputListener = () => void

let nextLineId = 0

function createLineId(): string {
  nextLineId += 1
  return String(nextLineId)
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function inferKind(text: string): OutputLineKind {
  if (/ERROR|failed/i.test(text)) return 'error'
  if (text.startsWith('→')) return 'out'
  if (text.startsWith('←')) return 'in'
  if (text.includes('(raw)')) return 'raw'
  return 'info'
}

function loadPersistedSelection(): string[] | null {
  try {
    const raw = localStorage.getItem(SELECTION_STORAGE_KEY)
    if (raw == null) return null
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return null
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0)
  } catch {
    return null
  }
}

function persistSelection(ids: readonly string[]): void {
  try {
    localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify([...ids]))
  } catch {
    /* private browsing / quota */
  }
}

class OutputChannelService {
  private channels = new Map<string, ChannelRecord>()
  private channelApis = new Map<string, OutputChannelApi>()
  private listeners = new Set<OutputListener>()
  private revision = 0
  /** Channels whose lines are shown in the Output panel (multi-select). */
  private selectedChannelIds = new Set<string>()
  /**
   * Last persisted selection (null = never saved → default to first channel).
   * Used when channels are created after refresh so Git isn’t overwritten by LSP.
   */
  private preferredSelectedIds: string[] | null = loadPersistedSelection()

  subscribe = (listener: OutputListener): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = () => this.revision

  private bump(): void {
    this.revision += 1
    for (const listener of this.listeners) listener()
  }

  private commitSelection(next: Set<string>, options?: { persist?: boolean }): void {
    this.selectedChannelIds = next
    if (options?.persist !== false) {
      this.preferredSelectedIds = [...next]
      persistSelection(this.preferredSelectedIds)
    }
    this.bump()
  }

  getChannels(): ReadonlyMap<string, ChannelRecord> {
    return this.channels
  }

  getSelectedChannelIds(): readonly string[] {
    return [...this.selectedChannelIds]
  }

  /** @deprecated Prefer getSelectedChannelIds — kept for single-channel call sites. */
  getActiveChannelId(): string | null {
    return this.selectedChannelIds.values().next().value ?? null
  }

  setActiveChannel(id: string): void {
    if (!this.channels.has(id)) return
    this.commitSelection(new Set([id]))
  }

  toggleChannelSelection(id: string): void {
    if (!this.channels.has(id)) return
    const next = new Set(this.selectedChannelIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    this.commitSelection(next)
  }

  setChannelSelected(id: string, selected: boolean): void {
    if (!this.channels.has(id)) return
    const next = new Set(this.selectedChannelIds)
    if (selected) next.add(id)
    else next.delete(id)
    this.commitSelection(next)
  }

  createChannel(name: string, id = slugify(name)): OutputChannelApi {
    const existing = this.channelApis.get(id)
    if (existing) return existing

    if (!this.channels.has(id)) {
      this.channels.set(id, { name, lines: [] })
      this.applyPreferredSelectionForNewChannel(id)
    }

    const api: OutputChannelApi = {
      name,
      append: (value, kind, payload) => this.append(id, value, kind, payload),
      appendLine: (value, kind, payload) => this.append(id, `${value}\n`, kind, payload),
      clear: () => this.clear(id),
      show: () => this.show(id),
    }
    this.channelApis.set(id, api)
    this.bump()
    return api
  }

  /**
   * Restore multi-select across reload: only auto-pick the first channel when
   * the user has never saved a preference. Otherwise wait for preferred ids.
   */
  private applyPreferredSelectionForNewChannel(id: string): void {
    const preferred = this.preferredSelectedIds
    if (preferred == null) {
      // No saved preference yet — pick the first channel created.
      if (this.selectedChannelIds.size === 0) {
        this.selectedChannelIds.add(id)
      }
      return
    }
    if (preferred.includes(id)) {
      this.selectedChannelIds.add(id)
    }
  }

  getChannel(id: string): OutputChannelApi | undefined {
    return this.channelApis.get(id)
  }

  clearSelectedChannels(): void {
    for (const id of this.selectedChannelIds) {
      const channel = this.channels.get(id)
      if (channel) channel.lines = []
    }
    this.bump()
  }

  getMergedLines(): OutputDisplayLine[] {
    const merged: OutputDisplayLine[] = []
    for (const id of this.selectedChannelIds) {
      const channel = this.channels.get(id)
      if (!channel) continue
      for (const line of channel.lines) {
        merged.push({
          ...line,
          channelId: id,
          channelName: channel.name,
        })
      }
    }
    merged.sort((a, b) => {
      if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp
      return Number(a.id) - Number(b.id)
    })
    return merged
  }

  private append(
    channelId: string,
    value: string,
    kind: OutputLineKind = 'info',
    payload?: unknown
  ): void {
    const channel = this.channels.get(channelId)
    if (!channel) return

    const normalized = value.replace(/\r\n/g, '\n')
    const parts = normalized.split('\n')
    const endsWithNewline = normalized.endsWith('\n')
    let attachPayload = payload !== undefined

    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index]
      const isLast = index === parts.length - 1
      if (part === '' && isLast && endsWithNewline) continue
      channel.lines.push({
        id: createLineId(),
        timestamp: Date.now(),
        text: part,
        kind: kind === 'info' ? inferKind(part) : kind,
        payload: attachPayload ? payload : undefined,
      })
      attachPayload = false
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
    if (!this.channels.has(channelId)) return
    const next = new Set(this.selectedChannelIds)
    next.add(channelId)
    this.selectedChannelIds = next
    // Skip during session restore so LSP/extension boot does not reopen a closed panel.
    if (!useWorkbenchStore.getState().isRestoringSession) {
      useWorkbenchStore.getState().setActivePanel('workbench.output')
    }
    // Do not persist — programmatic show() must not overwrite the user’s saved
    // Output channel selection across refresh.
    this.bump()
  }
}

export const outputChannelService = new OutputChannelService()

export function useOutputChannelState(): {
  channels: ReadonlyMap<string, ChannelRecord>
  selectedChannelIds: readonly string[]
  activeChannelId: string | null
} {
  useSyncExternalStore(
    outputChannelService.subscribe,
    outputChannelService.getSnapshot,
    outputChannelService.getSnapshot
  )
  return {
    channels: outputChannelService.getChannels(),
    selectedChannelIds: outputChannelService.getSelectedChannelIds(),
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
      if (parsed.error)
        return `response id=${String(parsed.id)} ERROR: ${JSON.stringify(parsed.error)}`
      return `response id=${String(parsed.id)} OK`
    }
    return JSON.stringify(parsed)
  } catch {
    return raw.length > 240 ? `${raw.slice(0, 240)}…` : raw
  }
}
