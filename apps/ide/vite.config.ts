import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '../..')
const pkg = JSON.parse(readFileSync(path.join(__dirname, 'package.json'), 'utf-8')) as {
  version: string
}

const pkgAliases = ['ide-extension-api', 'ide-host', 'ide-project', 'ide-protocol', 'ui'].map(
  (name) => ({
    find: `@4d/${name}`,
    replacement: path.resolve(root, `packages/${name}/src/index.ts`),
  })
)

const extAliases = [
  { find: '@4d/ide-icons', file: 'icons/src/index.ts' },
  { find: '@4d/ide-explorer', file: 'explorer/src/index.tsx' },
  { find: '@4d/ide-git', file: 'git/src/index.tsx' },
  { find: '@4d/ide-4d-lsp', file: '4d-lsp/src/index.tsx' },
  { find: '@4d/ide-method', file: 'method/src/index.tsx' },
  { find: '@4d/ide-core', file: 'core/src/index.tsx' },
  { find: '@4d/ide-structure', file: 'structure/src/index.tsx' },
  { find: '@4d/ide-preferences', file: 'preferences/src/index.tsx' },
  { find: '@4d/ide-project-settings', file: 'project-settings/src/index.ts' },
].map(({ find, file }) => ({
  find,
  replacement: path.resolve(root, `ext/${file}`),
}))

export default defineConfig({
  plugins: [react()],
  envPrefix: ['VITE_', 'TAURI_'],
  base: '/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  resolve: {
    dedupe: ['@4d/ide-host', '@4d/ide-protocol'],
    alias: [
      {
        find: '@4d/ui/styles',
        replacement: path.resolve(root, 'packages/ui/src/styles/globals.css'),
      },
      {
        find: '@4d/ui/themes',
        replacement: path.resolve(root, 'packages/ui/src/themes'),
      },
      {
        find: '@4d/ui/code-editor',
        replacement: path.resolve(root, 'packages/ui/src/code-editor.ts'),
      },
      {
        find: '@4d/ui/lib/monaco-4d',
        replacement: path.resolve(root, 'packages/ui/src/lib/monaco-4d.ts'),
      },
      {
        find: '@4d/ui/editor-prefs',
        replacement: path.resolve(root, 'packages/ui/src/components/editor-prefs.ts'),
      },
      ...pkgAliases,
      ...extAliases,
    ],
  },
  optimizeDeps: {
    exclude: ['@monaco-editor/react', '@4d/base64-decoder'],
  },
  server: {
    port: 3006,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: process.env.TAURI_ENV_PLATFORM === 'windows' ? 'chrome105' : 'safari14',
    minify: !process.env.TAURI_ENV_DEBUG ? 'esbuild' : false,
    sourcemap: !!process.env.TAURI_ENV_DEBUG,
    chunkSizeWarningLimit: 10_000,
  },
})
