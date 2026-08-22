import { col, edge, flowDocument, guideNote, node } from './helpers'

const GUIDE = `# Operators tour

This flow shows how **stream operators** transform a single value into a pipeline of items — the same idea as [RxJS operators](https://rxjs.dev/guide/operators).

## What runs

1. **Seed** — \`evaluate\` returns a plain JS array \`[1…10]\` (one emission).
2. **Flatten** — \`ConcatMap\` turns that array into a **stream of numbers** (one emission per element).
3. **Filter** — keeps even numbers only (\`2, 4, 6, …\`).
4. **Map** — doubles each remaining number (\`item * 2\`).
5. **Take** — keeps the first 3 items, then completes.
6. **ToArray** — collects the remaining stream into one array for logging.

\`\`\`mermaid
flowchart LR
  Seed[Evaluate] --> Flat[ConcatMap]
  Flat --> Filter[Filter even]
  Filter --> Map[Map x2]
  Map --> Take[Take 3]
  Take --> Arr[ToArray]
  Arr --> Log
\`\`\`

Expected log payload: \`[4, 8, 12]\` (from 2→4, 4→8, 6→12).

## Tips

- Expressions see \`item\` (current emission), plus \`vars\` / \`env\` / \`inputs\`.
- Prefer **ConcatMap** / **MergeMap** to fan out arrays; **Map** alone receives the whole array as one \`item\`.
- **ForkJoin** (not used here) waits for several upstream branches — useful after parallel queries.

## Resources

- [RxJS operators overview](https://rxjs.dev/guide/operators)
- Flows palette → **Operators** category for Map, Filter, Buffer, Debounce, ForkJoin, …
`

/**
 * Teach stream operators: seed array → flatten → filter → map → take → toArray.
 */
export function createOperatorsFlow() {
  return flowDocument({
    id: 'template-operators',
    name: 'Operators tour',
    description:
      'Seed an array, flatten it, then Filter / Map / Take / ToArray — with notes and a diagram.',
    tags: ['operators', 'evaluate', 'streams'],
    nodes: [
      guideNote(GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'seed',
        'evaluate',
        { x: col(1), y: 0 },
        {
          name: 'Seed 1…10',
          notes:
            'Returns one value (an array). Downstream ConcatMap expands it into individual emissions.',
          config: {
            code: `async function main() {
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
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
          notes:
            'Expression returns an array → ConcatMap subscribes to each element in order (like RxJS concatMap + from).',
          config: { expression: 'Array.isArray(item) ? item : [item]' },
        }
      ),
      node(
        'evens',
        'opFilter',
        { x: col(3), y: 0 },
        {
          name: 'Keep even',
          notes:
            'Truthy expression keeps the item; falsy drops it. Odds are dropped before doubling.',
          config: { expression: 'Number(item) % 2 === 0' },
        }
      ),
      node(
        'double',
        'opMap',
        { x: col(4), y: 0 },
        {
          name: 'Double',
          notes: '`item` is each even number from Filter.',
          config: { expression: 'Number(item) * 2' },
        }
      ),
      node(
        'take3',
        'opTake',
        { x: col(5), y: 0 },
        {
          name: 'Take 3',
          notes: 'Completes the upstream after N items — useful to cap large selections.',
          config: { count: 3 },
        }
      ),
      node(
        'collect',
        'opToArray',
        { x: col(6), y: 0 },
        {
          name: 'To array',
          notes: 'Buffers until complete, then emits one array (handy before Log / Create).',
          config: {},
        }
      ),
      node(
        'log',
        'log',
        { x: col(7), y: 0 },
        {
          name: 'Log result',
          notes: '`{{inputs.in}}` is the array from ToArray.',
          config: {
            message: 'Operators result (expect [4, 8, 12]): {{inputs.in}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'seed'),
      edge('e1', 'seed', 'flatten'),
      edge('e2', 'flatten', 'evens'),
      edge('e3', 'evens', 'double'),
      edge('e4', 'double', 'take3'),
      edge('e5', 'take3', 'collect'),
      edge('e6', 'collect', 'log'),
    ],
  })
}
