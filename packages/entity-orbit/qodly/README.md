# EntityOrbit — Qodly custom component

Record relationship graph for a single entity (center = `__KEY`, rings = related entities with counts). Click a node to emit `onclick` so the page can open its detail module.

## Use in a Qodly component project

1. Scaffold a custom-component project (`npx @qodly/cli init`) or add a component (`npx @qodly/cli new component`).
2. Copy `EntityOrbit/` into that project's `src/components/` and export it from `src/components/index.tsx`:

```tsx
import EntityOrbit from './EntityOrbit'

export default {
  EntityOrbit,
}
```

3. Depend on `@4d/entity-orbit` (this package) or copy `packages/entity-orbit/src` next to the component and point the relative imports in `EntityOrbit.render.tsx` / `EntityOrbit.build.tsx` at that folder.
4. Bind the component to an **entity** / **object** datasource. Optional `labelAttribute` picks the center title.
5. Handle **On Click**. The payload is:

```ts
{
  type: 'center' | 'relatedEntity' | 'relatedEntities'
  dataclassName?: string
  entityKey?: string
  relation?: string
  count?: number
}
```

Open the existing detail page / module from that event — the component does not navigate itself.
