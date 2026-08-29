import type { ExtensionMessageCatalog } from '@4d/ide-extension-api'

export const gitMessages: ExtensionMessageCatalog = {
  en: {
    'commands.category': 'Git',
    'commands.checkout': 'Checkout Branch…',
    'palette.checkoutBranch': 'Checkout Branch…',
    'palette.checkoutBranchHint': 'Switch to a local or remote branch',
    'palette.placeholderBranches': 'Checkout a branch…',
    'palette.branchesLocal': 'Local',
    'palette.branchesRemote': 'Remotes',
    'palette.branchCurrent': 'Current',
  },
  fr: {
    'commands.category': 'Git',
    'commands.checkout': 'Basculer de branche…',
    'palette.checkoutBranch': 'Basculer de branche…',
    'palette.checkoutBranchHint': 'Passer à une branche locale ou distante',
    'palette.placeholderBranches': 'Basculer vers une branche…',
    'palette.branchesLocal': 'Locales',
    'palette.branchesRemote': 'Distantes',
    'palette.branchCurrent': 'Courante',
  },
}
