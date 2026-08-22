import { col, edge, flowDocument, guideNote, node } from './helpers'

const GUIDE = `# Operators · Slice

Trim a stream with **Distinct**, **Skip**, and **Take last** — the same family as [RxJS filtering operators](https://rxjs.dev/guide/operators).

## What runs

1. **Seed** returns \`[1, 1, 2, 2, 3, 3, 4]\` (duplicates on purpose).
2. **Flatten** emits one number at a time.
3. **Distinct** drops consecutive repeats → \`1, 2, 3, 4\`.
4. **Skip 1** drops the first remaining item → \`2, 3, 4\`.
5. **Take last 2** waits for complete, then keeps \`3, 4\`.
6. **ToArray** collects them for logging.

\`\`\`mermaid
flowchart LR
  Seed[Evaluate] --> Flat[ConcatMap]
  Flat --> Dist[Distinct]
  Dist --> Skip[Skip 1]
  Skip --> Last[Take last 2]
  Last --> Arr[ToArray]
  Arr --> Log
\`\`\`

Expected log payload: \`[3, 4]\`.

## Tips

- Distinct here is \`distinctUntilChanged\` (consecutive only). Non-adjacent repeats still pass.
- **Take** cuts from the *front* and completes early; **Take last** must see the whole stream.
- **Buffer count** (not used here) groups items into arrays of N.

## Resources

- [RxJS distinctUntilChanged](https://rxjs.dev/api/operators/distinctUntilChanged)
- Flows palette → **Operators** → Filter / Take / Skip
`

/** Teach Distinct → Skip → Take last on a flattened list. */
export function createOperatorsSliceFlow() {
  return flowDocument({
    id: 'template-operators-slice',
    name: 'Operators · Slice',
    description: 'Flatten duplicates, then Distinct / Skip / Take last — collect [3, 4].',
    tags: ['operators', 'distinct', 'skip', 'takeLast', 'streams'],
    nodes: [
      guideNote(GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'seed',
        'evaluate',
        { x: col(1), y: 0 },
        {
          name: 'Seed with dupes',
          notes: 'Consecutive duplicates so Distinct has something to drop.',
          config: {
            code: `async function main() {
  return [1, 1, 2, 2, 3, 3, 4]
}`,
          },
        }
      ),
      node(
        'flatten',
        'opConcatMap',
        { x: col(2), y: 0 },
        {
          name: 'Flatten array',
          config: { expression: 'Array.isArray(item) ? item : [item]' },
        }
      ),
      node(
        'distinct',
        'opDistinct',
        { x: col(3), y: 0 },
        {
          name: 'Distinct',
          notes: 'Drops an item when it equals the previous emission (distinctUntilChanged).',
        }
      ),
      node(
        'skip1',
        'opSkip',
        { x: col(4), y: 0 },
        {
          name: 'Skip 1',
          notes: 'Discards the first item after Distinct (`1`), then passes the rest.',
          config: { count: 1 },
        }
      ),
      node(
        'last2',
        'opTakeLast',
        { x: col(5), y: 0 },
        {
          name: 'Take last 2',
          notes: 'Buffers until complete, then emits the last N items.',
          config: { count: 2 },
        }
      ),
      node(
        'collect',
        'opToArray',
        { x: col(6), y: 0 },
        {
          name: 'To array',
        }
      ),
      node(
        'log',
        'log',
        { x: col(7), y: 0 },
        {
          name: 'Log result',
          config: {
            message: 'Slice (expect [3, 4]): {{inputs.in}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'seed'),
      edge('e1', 'seed', 'flatten'),
      edge('e2', 'flatten', 'distinct'),
      edge('e3', 'distinct', 'skip1'),
      edge('e4', 'skip1', 'last2'),
      edge('e5', 'last2', 'collect'),
      edge('e6', 'collect', 'log'),
    ],
  })
}
