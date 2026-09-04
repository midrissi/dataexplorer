import { expect, test } from '@playwright/test'
import { waitForDataclassesLoaded } from './helpers/app'
import { login } from './helpers/auth'
import { createAppPage } from './pages'

test.describe('Entity orbit', () => {
  test.beforeEach(async ({ page }) => {
    await login(page)
  })

  test('opens an empty orbit from the command palette', async ({ page }) => {
    const app = createAppPage(page)
    await app.entityOrbit.openFromCommandPalette()
    await expect(app.tabs.tab(/entity orbit/i)).toBeVisible({ timeout: 5000 })
    await expect(app.entityOrbit.empty).toBeVisible({ timeout: 5000 })
    await expect(app.entityOrbit.emptyTitle).toBeVisible()
  })

  test('opens orbit for the selected record from the entity header', async ({ page }) => {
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

    await expect(app.tabs.tab(/entity orbit/i)).toBeVisible({ timeout: 5000 })
    await expect(app.entityOrbit.panel).toBeVisible({ timeout: 10_000 })
    await expect(app.entityOrbit.manyToOneFilter).toBeVisible()
    await expect(app.entityOrbit.oneToManyFilter).toBeVisible()
    await expect(app.entityOrbit.panel.getByText(/ · /).first()).toBeVisible()
  })

  test('toggles relation-type filters', async ({ page }) => {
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

    await expect(app.entityOrbit.manyToOneFilter).toBeVisible({ timeout: 10_000 })
    await expect(app.entityOrbit.manyToOneFilter).toHaveAttribute('aria-pressed', 'true')
    await app.entityOrbit.manyToOneFilter.click()
    await expect(app.entityOrbit.manyToOneFilter).toHaveAttribute('aria-pressed', 'false')
    await app.entityOrbit.manyToOneFilter.click()
    await expect(app.entityOrbit.manyToOneFilter).toHaveAttribute('aria-pressed', 'true')
  })
})
