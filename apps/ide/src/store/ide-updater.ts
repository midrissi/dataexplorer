import { create } from 'zustand'

export type IdeUpdaterPhase =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'skipped'
  | 'downloading'
  | 'ready'
  | 'error'

export type IdeUpdaterProgress = {
  downloaded: number
  contentLength: number | null
}

export type IdeUpdaterSnapshot = {
  phase: IdeUpdaterPhase
  currentVersion: string
  latestVersion: string | null
  channelLatestVersion: string | null
  releaseNotes: string | null
  progress: IdeUpdaterProgress | null
  error: string | null
  lastCheckedAt: number | null
  skippedVersion: string | null
  installingVersion: string | null
}

type IdeUpdaterRequests = {
  checkRequestId: number
  installRequestId: number
  installTargetVersion: string | null
  relaunchRequestId: number
  skipRequestId: number
  unskipRequestId: number
}

type IdeUpdaterActions = {
  applySnapshot: (patch: Partial<IdeUpdaterSnapshot>) => void
  checkForUpdates: () => void
  installUpdate: () => void
  installVersion: (version: string) => void
  relaunchApp: () => void
  skipUpdate: () => void
  unskipUpdate: () => void
}

export type IdeUpdaterState = IdeUpdaterSnapshot & IdeUpdaterRequests & IdeUpdaterActions

const INITIAL_SNAPSHOT: IdeUpdaterSnapshot = {
  phase: 'idle',
  currentVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '',
  latestVersion: null,
  channelLatestVersion: null,
  releaseNotes: null,
  progress: null,
  error: null,
  lastCheckedAt: null,
  skippedVersion: null,
  installingVersion: null,
}

export const useIdeUpdaterStore = create<IdeUpdaterState>((set) => ({
  ...INITIAL_SNAPSHOT,
  checkRequestId: 0,
  installRequestId: 0,
  installTargetVersion: null,
  relaunchRequestId: 0,
  skipRequestId: 0,
  unskipRequestId: 0,
  applySnapshot: (patch) => set((state) => ({ ...state, ...patch })),
  checkForUpdates: () => set((state) => ({ checkRequestId: state.checkRequestId + 1 })),
  installUpdate: () =>
    set((state) => ({
      installRequestId: state.installRequestId + 1,
      installTargetVersion: null,
    })),
  installVersion: (version) =>
    set((state) => ({
      installRequestId: state.installRequestId + 1,
      installTargetVersion: version,
    })),
  relaunchApp: () => set((state) => ({ relaunchRequestId: state.relaunchRequestId + 1 })),
  skipUpdate: () => set((state) => ({ skipRequestId: state.skipRequestId + 1 })),
  unskipUpdate: () => set((state) => ({ unskipRequestId: state.unskipRequestId + 1 })),
}))
