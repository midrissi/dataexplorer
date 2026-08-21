import { BasePage } from './base.page'

export class FlowsPage extends BasePage {
  readonly canvas = this.page.getByRole('region', { name: /^flows$/i })

  readonly footerButton = this.page.locator('footer').getByRole('button', {
    name: /^(open flows|flows)$/i,
  })

  async openFromFooter(): Promise<void> {
    await this.footerButton.click()
    await this.pause(800)
  }

  async ensureOperatorsTour(): Promise<void> {
    const emptyTour = this.page.getByRole('button', { name: /operators tour/i }).first()
    if (await this.isVisible(emptyTour, 2500)) {
      await emptyTour.click()
      await this.canvas.waitFor({ state: 'visible', timeout: 10_000 })
      await this.pause(800)
      const fit = this.page.getByRole('button', { name: /fit to view|fit view/i }).first()
      if (await this.isVisible(fit, 2000)) {
        await fit.click()
        await this.pause(500)
      }
      return
    }

    if (await this.isVisible(this.canvas, 2000)) {
      const fit = this.page.getByRole('button', { name: /fit to view/i }).first()
      if (await this.isVisible(fit, 1500)) {
        await fit.click()
        await this.pause(500)
      }
      return
    }

    const newFlow = this.page.getByRole('button', { name: /new flow/i }).first()
    await newFlow.click()
    await this.pause(400)
    await this.page.getByRole('menuitem', { name: /operators tour/i }).click()
    await this.canvas.waitFor({ state: 'visible', timeout: 10_000 })
    await this.pause(1200)
  }
}
