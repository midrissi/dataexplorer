import { BasePage } from './base.page'
import { CommandPalettePage } from './command-palette.page'

export class EntityOrbitPage extends BasePage {
  readonly tab = this.page.getByRole('tab', { name: /entity orbit/i })

  readonly empty = this.page.getByTestId('entity-orbit-empty')

  readonly emptyTitle = this.empty.getByText('Select a record', { exact: true })

  readonly panel = this.page.getByTestId('entity-orbit')

  readonly showInOrbit = this.page.getByRole('button', { name: /show in orbit/i })

  readonly manyToOneFilter = this.page.getByRole('button', { name: /many to one/i })

  readonly oneToManyFilter = this.page.getByRole('button', { name: /one to many/i })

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
