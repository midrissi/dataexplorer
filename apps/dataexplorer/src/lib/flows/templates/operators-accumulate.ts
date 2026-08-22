import { col, edge, flowDocument, guideNote, node, row } from './helpers'

const FLATTEN = {
  expression: 'Array.isArray(item) ? item : [item]',
} as const

const GUIDE = `# Operators · Accumulate

**Scan** emits a running total after every item. **Reduce** waits until the stream **completes**, then emits one final value — like [scan](https://rxjs.dev/api/operators/scan) vs [reduce](https://rxjs.dev/api/operators/reduce).

## What runs

1. **Seed** returns \`[1, 2, 3, 4]\` (one emission).
2. **Flatten** turns that into a stream of numbers.
3. The stream **fans out**:
   - **Scan** → **ToArray** → running totals \`[1, 3, 6, 10]\`
   - **Reduce** → a single sum \`10\`

\`\`\`mermaid
flowchart LR
  Seed[Evaluate] --> Flat[ConcatMap]
  Flat --> Scan
  Flat --> Reduce
  Scan --> Arr[ToArray]
  Arr --> LogScan
  Reduce --> LogReduce
\`\`\`

Expected: scan log \`[1, 3, 6, 10]\`; reduce log \`10\`.

## Tips

- Both expressions see \`acc\` (accumulator) and \`item\` (current emission).
- Set a **seed** in the inspector (JSON) so the first item has a starting \`acc\`.
- Prefer Reduce when you only need the final aggregate (count, sum, concat).

## Resources

- [RxJS scan](https://rxjs.dev/api/operators/scan) · [reduce](https://rxjs.dev/api/operators/reduce)
- Flows palette → **Operators** → Map / Scan / Reduce
`

/** Teach Scan vs Reduce on a flattened number stream. */
export function createOperatorsAccumulateFlow() {
  return flowDocument({
    id: 'template-operators-accumulate',
    name: 'Operators · Accumulate',
    description: 'Flatten a list, then Scan running totals and Reduce a single sum.',
    tags: ['operators', 'scan', 'reduce', 'streams'],
    nodes: [
      guideNote(GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'seed',
        'evaluate',
        { x: col(1), y: 0 },
        {
          name: 'Seed 1…4',
          notes: 'One array emission. ConcatMap expands it so Scan / Reduce see each number.',
          config: {
            code: `async function main() {
  return [1, 2, 3, 4]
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
          notes: 'Fan-out: the same number stream feeds Scan and Reduce.',
          config: FLATTEN,
        }
      ),
      node(
        'scan',
        'opScan',
        { x: col(3), y: row(-0.5) },
        {
          name: 'Scan totals',
          notes: 'Emits after every item: 1, then 1+2, then 1+2+3, …',
          config: { expression: '(acc ?? 0) + Number(item)', seed: '0' },
        }
      ),
      node(
        'collect',
        'opToArray',
        { x: col(4), y: row(-0.5) },
        {
          name: 'To array',
          notes: 'Collects every Scan emission into one array for logging.',
        }
      ),
      node(
        'logScan',
        'log',
        { x: col(5), y: row(-0.5) },
        {
          name: 'Log scan',
          config: {
            message: 'Scan (expect [1, 3, 6, 10]): {{inputs.in}}',
            level: 'info',
          },
        }
      ),
      node(
        'reduce',
        'opReduce',
        { x: col(3), y: row(0.5) },
        {
          name: 'Reduce sum',
          notes: 'Waits until Flatten completes, then emits one value (the sum).',
          config: { expression: '(acc ?? 0) + Number(item)', seed: '0' },
        }
      ),
      node(
        'logReduce',
        'log',
        { x: col(4), y: row(0.5) },
        {
          name: 'Log reduce',
          config: {
            message: 'Reduce (expect 10): {{inputs.in}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'seed'),
      edge('e1', 'seed', 'flatten'),
      edge('e2', 'flatten', 'scan'),
      edge('e3', 'scan', 'collect'),
      edge('e4', 'collect', 'logScan'),
      edge('e5', 'flatten', 'reduce'),
      edge('e6', 'reduce', 'logReduce'),
    ],
  })
}
