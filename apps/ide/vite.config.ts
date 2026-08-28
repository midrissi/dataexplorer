import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '../..')

const pkgAliases = [
  'ide-extension-api',
  'ide-host',
  'ide-project',
  'ide-protocol',
  'ide-ext-explorer',
  'ide-ext-method',
  'ide-ext-settings',
  'ide-ext-structure',
  'ide-ext-ai',
  'ui',
].map((name) => ({
  find: `@4d/${name}`,
  replacement: path.resolve(root, `packages/${name}/src/index.ts`),
}))

export default defineConfig({
  plugins: [react()],
  envPrefix: ['VITE_', 'TAURI_'],
  base: '/',
  resolve: {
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
        find: '@4d/ui/editor-prefs',
        replacement: path.resolve(root, 'packages/ui/src/components/editor-prefs.ts'),
      },
      ...pkgAliases,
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
