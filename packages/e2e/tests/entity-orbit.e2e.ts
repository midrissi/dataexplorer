import { expect, test } from '@playwright/test'
import { waitForDataclassesLoaded } from './helpers/app'
import { login } from './helpers/auth'
import { createAppPage } from './pages'

test.describe('Relations graph', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
  })

  test('opens an empty Relations view from the command palette', async ({ page }) => {
    const app = createAppPage(page)
    await app.entityOrbit.openFromCommandPalette()
    await expect(app.tabs.tab(/relations/i)).toBeVisible({ timeout: 5000 })
    await expect(app.entityOrbit.empty).toBeVisible({ timeout: 5000 })
    await expect(app.entityOrbit.emptyTitle).toBeVisible()
  })

  test('opens Relations for the selected record from the entity header', async ({ page }) => {
    const app = createAppPage(page)
    await waitForDataclassesLoaded(page)
    if (!(await app.home.openFirstDataclass())) {
      test.skip()
    }
    if (!(await app.dataclassView.openFirstEntity())) {
      test.skip()
    }
    if (!(await app.entityOrbit.openFromEntityHeader())) {
      test.skip()
    }

    await expect(app.tabs.tab(/ · /)).toBeVisible({ timeout: 5000 })
    await expect(app.entityOrbit.panel).toBeVisible({ timeout: 10_000 })
    await expect(app.entityOrbit.detailsPanel).toBeVisible()
    await expect(app.entityOrbit.canvas.or(app.entityOrbit.noRelationsTitle)).toBeVisible({
      timeout: 10_000,
    })

    if (await app.entityOrbit.canvas.isVisible()) {
      await expect(app.entityOrbit.toolbar).toBeVisible()
      const centerNode = app.entityOrbit.canvas.locator('[data-center="true"]')
      await expect(centerNode).toBeVisible({ timeout: 5000 })
    }
  })
})
