import {
  projectSettingsFilePath,
  projectSettingsLsKey,
  USER_SETTINGS_LS_KEY,
  userSettingsFilePath,
} from './configuration-builtins'
import {
  normalizeSettingsRoot,
  parseSettingsObject,
  stringifySettingsObject,
} from './configuration-layers'
import type { NativeBridge } from './native-bridge'

export interface ConfigurationPersistence {
  loadUser(): Promise<Record<string, unknown>>
  saveUser(values: Record<string, unknown>): Promise<void>
  loadProject(root: string): Promise<Record<string, unknown>>
  saveProject(root: string, values: Record<string, unknown>): Promise<void>
  /** Absolute path to user settings.json, or null when using localStorage / virtual docs. */
  ensureUserFile(): Promise<string | null>
  /** Absolute path to project settings.json, or null when using localStorage / virtual docs. */
  ensureProjectFile(root: string): Promise<string | null>
  userFilePath(): string | null
  projectFilePath(root: string): string
  watchUser(onChange: () => void): () => void
  watchProject(root: string, onChange: () => void): () => void
  /** True when user settings cannot live on a real filesystem path. */
  usesVirtualUserDocuments(): boolean
}

function readLocalStorage(key: string): Record<string, unknown> {
  try {
    return parseSettingsObject(localStorage.getItem(key))
  } catch {
    return {}
  }
}

function writeLocalStorage(key: string, values: Record<string, unknown>): void {
  try {
    localStorage.setItem(key, stringifySettingsObject(values).trimEnd())
  } catch {
    /* private browsing / quota */
  }
}

export function createConfigurationPersistence(bridge: NativeBridge): ConfigurationPersistence {
  let homeDir: string | null | undefined
  let suppressUserWatch = 0
  let suppressProjectWatch = 0

  async function resolveHome(): Promise<string | null> {
    if (homeDir !== undefined) return homeDir
    if (!bridge.getHomeDir) {
      homeDir = null
      return null
    }
    try {
      homeDir = await bridge.getHomeDir()
    } catch {
      homeDir = null
    }
    return homeDir
  }

  async function readFileIfExists(path: string): Promise<Record<string, unknown> | null> {
    try {
      if (!(await bridge.exists(path))) return null
      const raw = await bridge.readTextFile(path)
      return parseSettingsObject(raw)
    } catch {
      return null
    }
  }

  async function writeSettingsFile(
    path: string,
    values: Record<string, unknown>
  ): Promise<boolean> {
    try {
      const dir = path.replace(/\\/g, '/').replace(/\/[^/]+$/, '')
      await bridge.mkdir(dir, { recursive: true })
      await bridge.writeTextFile(path, stringifySettingsObject(values))
      return true
    } catch {
      return false
    }
  }

  return {
    async loadUser() {
      const home = await resolveHome()
      if (home) {
        const fromFile = await readFileIfExists(userSettingsFilePath(home))
        if (fromFile) return fromFile
      }
      return readLocalStorage(USER_SETTINGS_LS_KEY)
    },

    async saveUser(values) {
      const home = await resolveHome()
      if (home) {
        suppressUserWatch += 1
        const ok = await writeSettingsFile(userSettingsFilePath(home), values)
        // Allow watchers to settle before accepting external events again.
        queueMicrotask(() => {
          suppressUserWatch = Math.max(0, suppressUserWatch - 1)
        })
        if (ok) return
      }
      writeLocalStorage(USER_SETTINGS_LS_KEY, values)
    },

    async loadProject(root) {
      const normalized = normalizeSettingsRoot(root)
      const filePath = projectSettingsFilePath(normalized)
      const fromFile = await readFileIfExists(filePath)
      if (fromFile && Object.keys(fromFile).length > 0) return fromFile
      if (fromFile) return fromFile
      return readLocalStorage(projectSettingsLsKey(normalized))
    },

    async saveProject(root, values) {
      const normalized = normalizeSettingsRoot(root)
      const filePath = projectSettingsFilePath(normalized)
      suppressProjectWatch += 1
      const ok = await writeSettingsFile(filePath, values)
      queueMicrotask(() => {
        suppressProjectWatch = Math.max(0, suppressProjectWatch - 1)
      })
      if (ok) return
      writeLocalStorage(projectSettingsLsKey(normalized), values)
    },

    async ensureUserFile() {
      const home = await resolveHome()
      if (!home) return null
      const path = userSettingsFilePath(home)
      const existing = await readFileIfExists(path)
      if (existing === null) {
        await writeSettingsFile(path, readLocalStorage(USER_SETTINGS_LS_KEY))
      }
      return path
    },

    async ensureProjectFile(root) {
      const normalized = normalizeSettingsRoot(root)
      const path = projectSettingsFilePath(normalized)
      const existing = await readFileIfExists(path)
      if (existing === null) {
        const fromLs = readLocalStorage(projectSettingsLsKey(normalized))
        const wrote = await writeSettingsFile(path, fromLs)
        if (!wrote) return null
      }
      return path
    },

    userFilePath() {
      if (!homeDir) return null
      return userSettingsFilePath(homeDir)
    },

    projectFilePath(root) {
      return projectSettingsFilePath(normalizeSettingsRoot(root))
    },

    watchUser(onChange) {
      let unwatch: (() => void) | null = null
      let cancelled = false
      void resolveHome().then((home) => {
        if (cancelled || !home) return
        const path = userSettingsFilePath(home)
        unwatch = bridge.watch(path, () => {
          if (suppressUserWatch > 0) return
          onChange()
        })
      })
      return () => {
        cancelled = true
        unwatch?.()
      }
    },

    watchProject(root, onChange) {
      const path = projectSettingsFilePath(normalizeSettingsRoot(root))
      return bridge.watch(path, () => {
        if (suppressProjectWatch > 0) return
        onChange()
      })
    },

    usesVirtualUserDocuments() {
      return homeDir == null
    },
  }
}
