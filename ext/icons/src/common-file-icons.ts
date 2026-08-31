import type { ExtensionManifest } from '@4d/ide-extension-api'

/**
 * Cross-cutting explorer icons (tooling, web, git, IDE folders).
 * Keep priorities below named 4D config files (25–35) and media (40) where those should win.
 */
export const COMMON_FILE_ICONS: NonNullable<ExtensionManifest['contributes']['fileIcons']> = [
  // --- Tooling / package managers ---
  {
    pattern: '**/node_modules',
    icon: 'boxes',
    color: 'text-amber-600 dark:text-amber-400',
    priority: 28,
    when: 'directory',
  },
  {
    pattern: '**/package.json',
    icon: 'package',
    color: 'text-amber-600 dark:text-amber-400',
    priority: 28,
  },
  {
    pattern: '**/{package-lock.json,pnpm-lock.yaml,yarn.lock,bun.lock,bun.lockb}',
    icon: 'package',
    color: 'text-muted-foreground',
    priority: 26,
  },

  // --- Env ---
  {
    pattern: '**/.env',
    icon: 'key-round',
    color: 'text-yellow-600 dark:text-yellow-400',
    priority: 28,
  },
  {
    pattern: '**/.env.*',
    icon: 'key-round',
    color: 'text-yellow-600 dark:text-yellow-400',
    priority: 28,
  },
  {
    pattern: '**/*.env',
    icon: 'key-round',
    color: 'text-yellow-600 dark:text-yellow-400',
    priority: 27,
  },

  // --- Git ---
  {
    pattern: '**/.git',
    icon: 'folder-git',
    color: 'text-orange-600 dark:text-orange-400',
    priority: 28,
    when: 'directory',
  },
  {
    pattern: '**/.git{ignore,attributes,modules,keep}',
    icon: 'git-branch',
    color: 'text-orange-600 dark:text-orange-400',
    priority: 28,
  },
  {
    pattern: '**/.git-blame-ignore-revs',
    icon: 'git-branch',
    color: 'text-orange-600 dark:text-orange-400',
    priority: 28,
  },

  // --- AI agent folders ---
  {
    pattern: '**/.{agents,claude,cursor,codex,gemini,windsurf}',
    icon: 'bot',
    color: 'text-violet-600 dark:text-violet-400',
    priority: 28,
    when: 'directory',
  },
  // --- Editor / CI folders (distinct from agents) ---
  {
    pattern: '**/.github',
    icon: 'folder-git',
    color: 'text-slate-600 dark:text-slate-300',
    priority: 28,
    when: 'directory',
  },
  {
    pattern: '**/.vscode',
    icon: 'folder-cog',
    color: 'text-blue-600 dark:text-blue-400',
    priority: 28,
    when: 'directory',
  },

  // --- Cursor / agent rule files ---
  {
    pattern: '**/.cursorrules',
    icon: 'file-cog',
    color: 'text-violet-600 dark:text-violet-400',
    priority: 28,
  },
  {
    pattern: '**/.cursorignore',
    icon: 'file-cog',
    color: 'text-violet-600 dark:text-violet-400',
    priority: 28,
  },
  {
    pattern: '**/{AGENTS,CLAUDE,GEMINI,CODEX}.md',
    icon: 'bot',
    color: 'text-violet-600 dark:text-violet-400',
    priority: 42,
  },

  // --- 4D Code IDE ---
  {
    pattern: '**/.4dcode',
    icon: 'folder-cog',
    color: 'text-sky-600 dark:text-sky-400',
    priority: 28,
    when: 'directory',
  },
  {
    pattern: '**/.4dcode/settings.json',
    icon: 'settings',
    color: 'text-sky-600 dark:text-sky-400',
    priority: 32,
  },

  // --- Project folders ---
  {
    pattern: '**/Documentation',
    icon: 'book-open',
    color: 'text-sky-600 dark:text-sky-400',
    priority: 22,
    when: 'directory',
  },
  {
    pattern: '**/Documentation/**',
    icon: 'book-open',
    color: 'text-sky-600 dark:text-sky-400',
    priority: 8,
    when: 'directory',
  },
  {
    pattern: '**/Components',
    icon: 'component',
    color: 'text-fuchsia-600 dark:text-fuchsia-400',
    priority: 22,
    when: 'directory',
  },
  {
    pattern: '**/Plugins',
    icon: 'plug',
    color: 'text-emerald-600 dark:text-emerald-400',
    priority: 22,
    when: 'directory',
  },
  {
    pattern: '**/{scripts,bin}',
    icon: 'square-terminal',
    color: 'text-teal-600 dark:text-teal-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/tools',
    icon: 'wrench',
    color: 'text-slate-600 dark:text-slate-300',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/Shared',
    icon: 'share-2',
    color: 'text-cyan-600 dark:text-cyan-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{test,tests,__tests__,e2e,spec,specs,fixtures,__mocks__,mocks}',
    icon: 'flask-conical',
    color: 'text-green-600 dark:text-green-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{image,images,img,imgs,picture,pictures,media,assets}',
    icon: 'images',
    color: 'text-emerald-600 dark:text-emerald-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{font,fonts}',
    icon: 'type',
    color: 'text-orange-600 dark:text-orange-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{audio,sound,sounds,music}',
    icon: 'music',
    color: 'text-pink-600 dark:text-pink-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{video,videos,movie,movies,film,films}',
    icon: 'film',
    color: 'text-rose-600 dark:text-rose-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{doc,docs}',
    icon: 'book-open',
    color: 'text-sky-600 dark:text-sky-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{locale,locales,i18n,l10n,translation,translations}',
    icon: 'languages',
    color: 'text-sky-600 dark:text-sky-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{style,styles,theme,themes,css}',
    icon: 'palette',
    color: 'text-pink-600 dark:text-pink-400',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{src,lib,libs,library}',
    icon: 'library',
    color: 'text-blue-600 dark:text-blue-400',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{dist,build,out,output,target,release}',
    icon: 'package-2',
    color: 'text-muted-foreground',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{coverage,reports,report}',
    icon: 'gauge',
    color: 'text-teal-600 dark:text-teal-400',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{public,static,www}',
    icon: 'globe',
    color: 'text-cyan-600 dark:text-cyan-400',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{vendor,third_party,third-party,external}',
    icon: 'boxes',
    color: 'text-muted-foreground',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{config,configs,configuration}',
    icon: 'folder-cog',
    color: 'text-slate-600 dark:text-slate-300',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{data,dataset,datasets}',
    icon: 'hard-drive',
    color: 'text-slate-600 dark:text-slate-300',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{tmp,temp,cache,caches}',
    icon: 'timer',
    color: 'text-muted-foreground',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{log,logs}',
    icon: 'scroll-text',
    color: 'text-muted-foreground',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{example,examples,sample,samples,demo,demos}',
    icon: 'sparkles',
    color: 'text-amber-600 dark:text-amber-400',
    priority: 16,
    when: 'directory',
  },
  {
    pattern: '**/{template,templates}',
    icon: 'layout-template',
    color: 'text-violet-500',
    priority: 18,
    when: 'directory',
  },
  {
    pattern: '**/{fixture,fixtures,snapshot,snapshots}',
    icon: 'layers',
    color: 'text-green-600 dark:text-green-400',
    priority: 16,
    when: 'directory',
  },

  // --- Web / source language files (below named JSON like roles.json) ---
  {
    pattern: '**/*.{html,htm}',
    icon: 'code-xml',
    color: 'text-orange-600 dark:text-orange-400',
    priority: 12,
  },
  {
    pattern: '**/*.{css,scss,sass,less}',
    icon: 'palette',
    color: 'text-pink-600 dark:text-pink-400',
    priority: 12,
  },
  {
    pattern: '**/*.{js,mjs,cjs,jsx}',
    icon: 'file-code',
    color: 'text-amber-600 dark:text-amber-400',
    priority: 12,
  },
  {
    pattern: '**/*.{ts,tsx,mts,cts}',
    icon: 'file-code',
    color: 'text-blue-600 dark:text-blue-400',
    priority: 12,
  },
  {
    pattern: '**/*.{py,pyw,pyi}',
    icon: 'file-code',
    color: 'text-green-600 dark:text-green-400',
    priority: 12,
  },
  {
    pattern: '**/*.{sh,bash,zsh,fish,ps1,bat,cmd}',
    icon: 'square-terminal',
    color: 'text-teal-600 dark:text-teal-400',
    priority: 12,
  },
  {
    pattern: '**/*.{yml,yaml}',
    icon: 'file-cog',
    color: 'text-rose-600 dark:text-rose-400',
    priority: 12,
  },
  {
    pattern: '**/*.{xml,xsd,xsl,xslt}',
    icon: 'code-xml',
    color: 'text-orange-500',
    priority: 10,
  },
  {
    pattern: '**/*.{toml,ini,cfg,conf}',
    icon: 'file-cog',
    color: 'text-muted-foreground',
    priority: 10,
  },
  {
    pattern: '**/*.txt',
    icon: 'scroll-text',
    color: 'text-muted-foreground',
    priority: 8,
  },
  {
    pattern: '**/*.json',
    icon: 'file-json',
    color: 'text-amber-700 dark:text-amber-300',
    priority: 5,
  },
]
