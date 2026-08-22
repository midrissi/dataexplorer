/**
 * Captures Flows docs screenshots (dark + light).
 * Usage: DATAEXPLORER_URL=http://localhost:3002 bun run ./scripts/capture-flows-screenshot.ts
 *        bun run ./scripts/capture-flows-screenshot.ts --mode dark 43
 */

import {
  bootstrapDocCaptureSession,
  FLOWS_SCREENSHOT_PAGE_NAMES,
  handleDocScreenshotCli,
  logDocScreenshotStep,
  parseDocScreenshotArgs,
  runDocScreenshotThemes,
} from './doc-screenshot-capture'

async function main(): Promise<void> {
  const selection = parseDocScreenshotArgs(process.argv.slice(2), FLOWS_SCREENSHOT_PAGE_NAMES)
  if (
    handleDocScreenshotCli(
      selection,
      './scripts/capture-flows-screenshot.ts',
      FLOWS_SCREENSHOT_PAGE_NAMES
    )
  ) {
    return
  }

  await runDocScreenshotThemes({
    label: 'Flows',
    defaultBaseUrl: 'http://localhost:3002',
    themes: selection.themes,
    concurrency: selection.concurrency,
    async capture(ctx) {
      const { app } = ctx
      logDocScreenshotStep('🎨', `Capturing ${ctx.theme} theme`)
      await bootstrapDocCaptureSession(ctx, {
        resetThemeToDefault: true,
        openFirstDataclass: false,
      })
      await app.tabs.closeClosableTabs()
      await app.tabs.goHome()
      await ctx.page.waitForTimeout(400)

      if (selection.isSelected('43-flows')) {
        logDocScreenshotStep('🔀', 'Flows canvas')
        await app.flows.openFromFooter()
        await app.flows.ensureOperatorsTour()
        await app.prepareForScreenshot()
        await app.screenshotEditor('43-flows')
      }
    },
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
