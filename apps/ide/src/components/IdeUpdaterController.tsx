import type { Update } from '@tauri-apps/plugin-updater'
import { useEffect, useEffectEvent, useRef } from 'react'
import {
  checkForUpdate,
  checkForUpdateAtTag,
  clearSkippedUpdateVersion,
  downloadAndInstall,
  fetchChannelLatestVersion,
  getSkippedUpdateVersion,
  normalizeIdeVersion,
  relaunchApp,
  setSkippedUpdateVersion,
} from '../lib/updater'
import { useIdeUpdaterStore } from '../store/ide-updater'

const INITIAL_CHECK_DELAY = 4000
const RECHECK_INTERVAL = 10 * 60 * 1000

function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine
}

/**
 * Headless IDE updater. Owns the Tauri {@link Update} handle and mirrors
 * serializable state into {@link useIdeUpdaterStore} for the status-bar UI.
 */
export function IdeUpdaterController() {
  const updateRef = useRef<Update | null>(null)
  const checkingRef = useRef(false)
  const phase = useIdeUpdaterStore((s) => s.phase)
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const checkRequestId = useIdeUpdaterStore((s) => s.checkRequestId)
  const installRequestId = useIdeUpdaterStore((s) => s.installRequestId)
  const relaunchRequestId = useIdeUpdaterStore((s) => s.relaunchRequestId)
  const skipRequestId = useIdeUpdaterStore((s) => s.skipRequestId)
  const unskipRequestId = useIdeUpdaterStore((s) => s.unskipRequestId)

  const lastCheckReq = useRef(0)
  const lastInstallReq = useRef(0)
  const lastRelaunchReq = useRef(0)
  const lastSkipReq = useRef(0)
  const lastUnskipReq = useRef(0)

  const replaceUpdate = useEffectEvent(async (next: Update | null) => {
    const prev = updateRef.current
    updateRef.current = next
    if (prev && prev !== next) {
      try {
        await prev.close()
      } catch {
        // Resource may already be consumed after install.
      }
    }
  })

  const runCheck = useEffectEvent(async () => {
    if (!isOnline()) return

    const currentPhase = phaseRef.current
    if (checkingRef.current || currentPhase === 'downloading' || currentPhase === 'ready') {
      return
    }

    checkingRef.current = true
    useIdeUpdaterStore.getState().applySnapshot({
      phase: 'checking',
      error: null,
      progress: null,
    })

    try {
      const [found, channelLatest] = await Promise.all([
        checkForUpdate(),
        fetchChannelLatestVersion(),
      ])
      const skipped = getSkippedUpdateVersion()
      const checkedAt = Date.now()

      if (found) {
        await replaceUpdate(found)
        const channel = channelLatest ?? found.version
        if (skipped === found.version) {
          useIdeUpdaterStore.getState().applySnapshot({
            phase: 'skipped',
            currentVersion: found.currentVersion,
            latestVersion: found.version,
            channelLatestVersion: channel,
            releaseNotes: found.body ?? null,
            progress: null,
            error: null,
            lastCheckedAt: checkedAt,
            skippedVersion: skipped,
            installingVersion: null,
          })
          return
        }
        if (skipped && skipped !== found.version) {
          clearSkippedUpdateVersion()
        }
        useIdeUpdaterStore.getState().applySnapshot({
          phase: 'available',
          currentVersion: found.currentVersion,
          latestVersion: found.version,
          channelLatestVersion: channel,
          releaseNotes: found.body ?? null,
          progress: null,
          error: null,
          lastCheckedAt: checkedAt,
          skippedVersion: null,
          installingVersion: null,
        })
        return
      }

      await replaceUpdate(null)
      const current = normalizeIdeVersion(useIdeUpdaterStore.getState().currentVersion || '')
      const fetchedTip = channelLatest ? normalizeIdeVersion(channelLatest) : null
      const tip =
        fetchedTip && current && fetchedTip === current ? fetchedTip : current || fetchedTip
      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'up-to-date',
        latestVersion: null,
        channelLatestVersion: tip,
        releaseNotes: null,
        progress: null,
        error: null,
        lastCheckedAt: checkedAt,
        skippedVersion: skipped,
        installingVersion: null,
      })
    } catch (err) {
      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'error',
        error: err instanceof Error ? err.message : String(err),
        progress: null,
        lastCheckedAt: Date.now(),
        installingVersion: null,
      })
    } finally {
      checkingRef.current = false
    }
  })

  const runInstall = useEffectEvent(async () => {
    if (phaseRef.current === 'downloading') return

    clearSkippedUpdateVersion()

    const targetVersion = useIdeUpdaterStore.getState().installTargetVersion

    try {
      if (targetVersion) {
        const normalized = normalizeIdeVersion(targetVersion)
        useIdeUpdaterStore.getState().applySnapshot({
          phase: 'checking',
          error: null,
          progress: null,
          installingVersion: normalized,
        })
        const tagged = await checkForUpdateAtTag(normalized)
        if (!tagged) {
          throw new Error(
            `No installable package found for v${normalized}. This build may be missing an updater manifest.`
          )
        }
        await replaceUpdate(tagged)
      } else if (!updateRef.current) {
        await runCheck()
      }

      const update = updateRef.current
      if (!update) return

      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'downloading',
        error: null,
        progress: { downloaded: 0, contentLength: null },
        skippedVersion: null,
        latestVersion: update.version,
        installingVersion: update.version,
        currentVersion: update.currentVersion,
        releaseNotes: update.body ?? null,
      })

      await downloadAndInstall(update, (progress) => {
        useIdeUpdaterStore.getState().applySnapshot({ progress })
      })
      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'ready',
        progress: null,
        error: null,
      })
    } catch (err) {
      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'error',
        error: err instanceof Error ? err.message : String(err),
        progress: null,
        installingVersion: null,
      })
    }
  })

  const runRelaunch = useEffectEvent(async () => {
    try {
      await relaunchApp()
    } catch (err) {
      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'error',
        error: err instanceof Error ? err.message : String(err),
      })
    }
  })

  const runSkip = useEffectEvent(() => {
    const update = updateRef.current
    const version = update?.version ?? useIdeUpdaterStore.getState().latestVersion
    if (!version) return
    if (phaseRef.current === 'downloading' || phaseRef.current === 'ready') return

    setSkippedUpdateVersion(version)
    useIdeUpdaterStore.getState().applySnapshot({
      phase: 'skipped',
      skippedVersion: version,
      error: null,
    })
  })

  const runUnskip = useEffectEvent(() => {
    const update = updateRef.current
    clearSkippedUpdateVersion()
    if (update) {
      useIdeUpdaterStore.getState().applySnapshot({
        phase: 'available',
        latestVersion: update.version,
        channelLatestVersion: useIdeUpdaterStore.getState().channelLatestVersion ?? update.version,
        releaseNotes: update.body ?? null,
        skippedVersion: null,
        error: null,
      })
      return
    }
    useIdeUpdaterStore.getState().applySnapshot({
      phase: 'idle',
      skippedVersion: null,
      latestVersion: null,
      releaseNotes: null,
    })
    void runCheck()
  })

  useEffect(() => {
    const skipped = getSkippedUpdateVersion()
    if (skipped) {
      useIdeUpdaterStore.getState().applySnapshot({ skippedVersion: skipped })
    }
  }, [])

  useEffect(() => {
    let initial: ReturnType<typeof setTimeout> | undefined
    let interval: ReturnType<typeof setInterval> | undefined

    const startTimers = () => {
      if (initial) clearTimeout(initial)
      if (interval) clearInterval(interval)
      initial = setTimeout(() => void runCheck(), INITIAL_CHECK_DELAY)
      interval = setInterval(() => void runCheck(), RECHECK_INTERVAL)
    }

    const stopTimers = () => {
      if (initial) clearTimeout(initial)
      if (interval) clearInterval(interval)
      initial = undefined
      interval = undefined
    }

    if (isOnline()) startTimers()

    const onOnline = () => {
      void runCheck()
      startTimers()
    }
    const onOffline = () => stopTimers()
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    return () => {
      stopTimers()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (checkRequestId === lastCheckReq.current) return
    lastCheckReq.current = checkRequestId
    if (checkRequestId === 0) return
    void runCheck()
  }, [checkRequestId])

  useEffect(() => {
    if (installRequestId === lastInstallReq.current) return
    lastInstallReq.current = installRequestId
    if (installRequestId === 0) return
    void runInstall()
  }, [installRequestId])

  useEffect(() => {
    if (relaunchRequestId === lastRelaunchReq.current) return
    lastRelaunchReq.current = relaunchRequestId
    if (relaunchRequestId === 0) return
    void runRelaunch()
  }, [relaunchRequestId])

  useEffect(() => {
    if (skipRequestId === lastSkipReq.current) return
    lastSkipReq.current = skipRequestId
    if (skipRequestId === 0) return
    runSkip()
  }, [skipRequestId])

  useEffect(() => {
    if (unskipRequestId === lastUnskipReq.current) return
    lastUnskipReq.current = unskipRequestId
    if (unskipRequestId === 0) return
    runUnskip()
  }, [unskipRequestId])

  return null
}
