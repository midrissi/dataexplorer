import { invoke } from '@tauri-apps/api/core'
import type { Update } from '@tauri-apps/plugin-updater'
import {
  fetchChannelLatestVersion,
  type IdeReleaseRef,
  listIdeReleases,
  normalizeIdeVersion,
} from './ide-releases'

export type { IdeReleaseRef }
export { fetchChannelLatestVersion, listIdeReleases, normalizeIdeVersion }

const isTauriDesktop = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export type DownloadProgress = {
  downloaded: number
  contentLength: number | null
}

export async function checkForUpdate(): Promise<Update | null> {
  if (!isTauriDesktop()) return null
  const { check } = await import('@tauri-apps/plugin-updater')
  // allowDowngrades was removed from CheckOptions in plugin-updater 2.14;
  // SHA-stamped tags still resolve via checkForUpdateAtTag / custom invoke.
  return check({
    headers: { Accept: 'application/octet-stream' },
  })
}

export async function checkForUpdateAtTag(tagOrVersion: string): Promise<Update | null> {
  if (!isTauriDesktop()) return null
  const { Update } = await import('@tauri-apps/plugin-updater')

  const metadata = await invoke<{
    rid: number
    currentVersion: string
    version: string
    date?: string
    body?: string
    rawJson: Record<string, unknown>
  } | null>('check_ide_update_for_tag', {
    tag: normalizeIdeVersion(tagOrVersion),
  })

  return metadata ? new Update(metadata) : null
}

export async function downloadAndInstall(
  update: Update,
  onProgress?: (progress: DownloadProgress) => void
): Promise<void> {
  let contentLength: number | null = null
  let downloaded = 0

  await update.downloadAndInstall(
    (event) => {
      switch (event.event) {
        case 'Started':
          contentLength = event.data.contentLength ?? null
          downloaded = 0
          onProgress?.({ downloaded, contentLength })
          break
        case 'Progress':
          downloaded += event.data.chunkLength
          onProgress?.({ downloaded, contentLength })
          break
        case 'Finished':
          onProgress?.({ downloaded: contentLength ?? downloaded, contentLength })
          break
      }
    },
    { headers: { Accept: 'application/octet-stream' } }
  )
}

export async function relaunchApp(): Promise<void> {
  if (!isTauriDesktop()) return
  const { relaunch } = await import('@tauri-apps/plugin-process')
  await relaunch()
}

const SKIPPED_UPDATE_KEY = 'ide-updater:skipped-version'

export function getSkippedUpdateVersion(): string | null {
  try {
    return localStorage.getItem(SKIPPED_UPDATE_KEY)
  } catch {
    return null
  }
}

export function setSkippedUpdateVersion(version: string): void {
  try {
    localStorage.setItem(SKIPPED_UPDATE_KEY, version)
  } catch {
    // ignore
  }
}

export function clearSkippedUpdateVersion(): void {
  try {
    localStorage.removeItem(SKIPPED_UPDATE_KEY)
  } catch {
    // ignore
  }
}
