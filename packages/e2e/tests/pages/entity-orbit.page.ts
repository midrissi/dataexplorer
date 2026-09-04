import { BasePage } from './base.page'
import { CommandPalettePage } from './command-palette.page'

export class EntityOrbitPage extends BasePage {
  readonly tab = this.page.getByRole('tab', { name: /relations/i })

  readonly empty = this.page.getByTestId('entity-orbit-empty')

  readonly emptyTitle = this.empty.getByText('Select a record', { exact: true })

  readonly panel = this.page.getByTestId('entity-orbit')

  readonly detailsPanel = this.page.getByTestId('relations-details-panel')

  readonly canvas = this.page.getByTestId('relations-graph-canvas')

  readonly toolbar = this.page.getByTestId('relations-graph-toolbar')

  orbitNode(nodeId: string) {
    return this.page.getByTestId(`relations-orbit-node-${nodeId}`)
  }

  readonly showInOrbit = this.page.getByRole('button', { name: /show relations/i })

  readonly noRelationsTitle = this.page.getByText('No related records', { exact: true })

  async openFromCommandPalette(): Promise<void> {
    const palette = new CommandPalettePage(this.page)
    await palette.openFromHeader()
    await palette.openEntityOrbit()
    await this.pause(400)
  }

  async openFromEntityHeader(): Promise<boolean> {
    if (!(await this.isVisible(this.showInOrbit, 4000))) {
      return false
    }
    await this.showInOrbit.click()
    await this.pause(500)
    return true
  }
}
