# 4D Code extension docs

Guides for building, packing, and installing extensions for 4D Code (`apps/ide`).

| Doc                                                       | Contents                                                                                             |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [Extension development tutorial](./extension-tutorial.md) | `4dext init`, folder layout, activate/deactivate, contributions, i18n, unpacked load, packing `.4de` |
| [Extension API reference](./extension-api.md)             | Manifest contributions and the most important runtime APIs (`ExtensionContext`, peers)               |

## Quick pointers

- **Scaffold:** `bunx 4dext init ./ext/my-ext`
- **Reference extension:** [`ext/daylane`](../../../ext/daylane) (Daylane)
- **Contract package:** [`@4d/ide-extension-api`](../../../packages/ide-extension-api)
- **Pack CLI:** [`@4d/ide-extension-pack`](../../../packages/ide-extension-pack) (`4dext`)
- **Built-in extensions:** [`apps/ide/src/lib/extension-loader.ts`](../src/lib/extension-loader.ts)
