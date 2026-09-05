#!/usr/bin/env bun
/**
 * Build and upload Data Explorer `latest.json` for a shared product release (`v*`).
 *
 * Matrix legs must set `uploadUpdaterJson: false` — tauri-action cannot reliably
 * replace an existing latest.json (ReleaseAsset already_exists).
 *
 * Usage:
 *   bun apps/desktop/scripts/publish-desktop-updater-json.ts --tag TAG [--repo owner/name] [--dry-run]
 */

import { $ } from 'bun'

type ReleaseAsset = {
  id: number
  name: string
  browser_download_url: string
  url: string
}

type LatestJson = {
  version: string
  notes: string
  pub_date: string
  platforms: Record<string, { signature: string; url: string }>
}

const DE_ASSET_RE = /data[\s._-]?explorer/i
const UPDATER_JSON_NAME = 'latest.json'

function parseArgs(argv: string[]) {
  let tag: string | null = null
  let repo: string | null = null
  let dryRun = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dry-run') dryRun = true
    else if (a === '--tag') tag = argv[++i] ?? null
    else if (a === '--repo') repo = argv[++i] ?? null
    else if (a === '--help' || a === '-h') {
      console.log(
        'Usage: publish-desktop-updater-json.ts --tag TAG [--repo owner/name] [--dry-run]'
      )
      process.exit(0)
    }
  }
  return { tag, repo, dryRun }
}

async function ghJson<T>(args: string[]): Promise<T> {
  const result = await $`gh ${args}`.quiet().nothrow()
  if (result.exitCode !== 0) {
    throw new Error(
      `gh ${args.join(' ')} failed:\n${result.stderr.toString() || result.stdout.toString()}`
    )
  }
  return JSON.parse(result.stdout.toString()) as T
}

/** Map a Tauri updater package filename to a platform key. */
export function platformFromDesktopUpdaterAsset(name: string): string | null {
  const n = name.toLowerCase()
  if (n.endsWith('.sig')) return null
  if (!DE_ASSET_RE.test(name)) return null

  if (n.includes('.app.tar.gz')) {
    if (n.includes('aarch64') || n.includes('arm64')) return 'darwin-aarch64'
    if (n.includes('x86_64') || n.includes('_x64') || n.includes('-x64')) {
      return 'darwin-x86_64'
    }
    return null
  }
  // Prefer AppImage for Linux updater (ignore .deb / .rpm).
  if (n.endsWith('.appimage') || n.includes('.appimage.')) {
    return 'linux-x86_64'
  }
  // Prefer .nsis.zip when both exist (caller should sort); -setup.exe is fallback.
  if (n.includes('.nsis.zip') || (n.includes('-setup') && n.endsWith('.zip'))) {
    return 'windows-x86_64'
  }
  if (n.includes('-setup') && n.endsWith('.exe')) {
    return 'windows-x86_64'
  }
  return null
}

/** Lower = preferred when multiple assets map to the same platform. */
export function desktopUpdaterAssetPriority(name: string): number {
  const n = name.toLowerCase()
  if (n.includes('.nsis.zip')) return 0
  if (n.includes('-setup') && n.endsWith('.zip')) return 1
  if (n.includes('-setup') && n.endsWith('.exe')) return 2
  return 10
}

function versionFromTag(tag: string): string {
  return tag.trim().replace(/^v/i, '')
}

async function downloadAssetText(repo: string, assetId: number): Promise<string> {
  const download =
    await $`gh api -H ${'Accept: application/octet-stream'} ${`repos/${repo}/releases/assets/${assetId}`}`.quiet()
  if (download.exitCode !== 0) {
    throw new Error(`Failed to download asset ${assetId}: ${download.stderr.toString()}`)
  }
  return download.stdout.toString()
}

async function uploadJson(repo: string, tag: string, path: string, dryRun: boolean) {
  if (dryRun) {
    console.log(`Dry run — would upload ${UPDATER_JSON_NAME} to ${repo}@${tag}`)
    return
  }

  const release = await ghJson<{ assets: { id: number; name: string }[] }>([
    'api',
    `repos/${repo}/releases/tags/${tag}`,
  ])
  const existing = release.assets.find((a) => a.name === UPDATER_JSON_NAME)
  if (existing) {
    const del =
      await $`gh api -X DELETE ${`repos/${repo}/releases/assets/${existing.id}`}`.nothrow()
    if (del.exitCode !== 0) {
      console.warn(`Warning: failed to delete old ${UPDATER_JSON_NAME} asset ${existing.id}`)
    }
  }

  const upload = await $`gh release upload ${tag} ${path} --repo ${repo} --clobber`.nothrow()
  if (upload.exitCode !== 0) {
    throw new Error(`Upload failed: ${upload.stderr.toString() || upload.stdout.toString()}`)
  }
  console.log(`Uploaded ${UPDATER_JSON_NAME} to ${repo}@${tag}`)
}

async function main() {
  const { tag: tagArg, repo: repoArg, dryRun } = parseArgs(process.argv.slice(2))
  if (!tagArg) {
    throw new Error('--tag is required')
  }

  const repo =
    repoArg ?? (await $`gh repo view --json nameWithOwner -q .nameWithOwner`.text()).trim()
  const tag = tagArg
  const version = versionFromTag(tag)

  console.log(`Publishing ${UPDATER_JSON_NAME} for ${repo}@${tag}${dryRun ? ' (dry-run)' : ''}`)

  const assets = (
    await ghJson<ReleaseAsset[]>([
      'api',
      `repos/${repo}/releases/tags/${tag}`,
      '--jq',
      '.assets',
    ])
  ).toSorted((a, b) => desktopUpdaterAssetPriority(a.name) - desktopUpdaterAssetPriority(b.name))

  const byName = new Map(assets.map((a) => [a.name, a]))
  const platforms: LatestJson['platforms'] = {}

  for (const asset of assets) {
    const platform = platformFromDesktopUpdaterAsset(asset.name)
    if (!platform) continue
    const sig = byName.get(`${asset.name}.sig`)
    if (!sig) {
      console.warn(`Skipping ${asset.name}: missing .sig`)
      continue
    }
    const signature = (await downloadAssetText(repo, sig.id)).trim()
    if (!signature) {
      throw new Error(`Empty signature for ${sig.name}`)
    }
    // Prefer earlier platforms if duplicates (e.g. multiple linux packages).
    if (platforms[platform]) {
      console.warn(`Skipping ${asset.name}: ${platform} already set`)
      continue
    }
    platforms[platform] = {
      signature,
      url: asset.browser_download_url,
    }
  }

  const platformCount = Object.keys(platforms).length
  if (platformCount === 0) {
    throw new Error(`No Data Explorer updater packages found on ${tag}`)
  }

  const latest: LatestJson = {
    version,
    notes: `Data Explorer ${version}`,
    pub_date: new Date().toISOString(),
    platforms,
  }

  console.log(
    JSON.stringify(
      {
        version: latest.version,
        platforms: Object.keys(latest.platforms),
      },
      null,
      2
    )
  )

  const outPath = `${process.env.TMPDIR || process.env.TMP || '/tmp'}/${UPDATER_JSON_NAME}`
  await Bun.write(outPath, `${JSON.stringify(latest, null, 2)}\n`)
  await uploadJson(repo, tag, outPath, dryRun)
}

if (import.meta.main) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  })
}
