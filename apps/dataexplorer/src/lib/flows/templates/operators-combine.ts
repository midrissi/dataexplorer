import { col, edge, flowDocument, guideNote, node, row } from './helpers'

const GUIDE = `# Operators · Combine

**ForkJoin** waits until every inbound branch **completes**, then emits **one array** of last values — the same idea as [RxJS forkJoin](https://rxjs.dev/api/index/function/forkJoin).

## What runs

1. **Start** fans out to two **Evaluate** branches (they run in parallel).
2. **Left** returns \`10\`; **Right** returns \`20\`.
3. **ForkJoin** waits for both, then emits \`[10, 20]\`.
4. **Log** prints the joined array.

\`\`\`mermaid
flowchart LR
  Start --> L[Evaluate 10]
  Start --> R[Evaluate 20]
  L --> Join[ForkJoin]
  R --> Join
  Join --> Log
\`\`\`

Expected log payload: \`[10, 20]\`.

## Tips

- Wire extra inputs on ForkJoin (\`in\`, \`in2\`, …) for more branches.
- **CombineLatest** re-emits whenever *any* branch emits; **Zip** pairs by index; **Merge** interleaves.
- Use ForkJoin after parallel HTTP / query blocks when you need every result before continuing.

## Resources

- [RxJS forkJoin](https://rxjs.dev/api/index/function/forkJoin)
- Flows palette → **Operators** → Combine
`

/** Teach ForkJoin: two parallel evaluate branches → one array. */
export function createOperatorsCombineFlow() {
  return flowDocument({
    id: 'template-operators-combine',
    name: 'Operators · Combine',
    description: 'Fan out from Start, then ForkJoin two branches into one array.',
    tags: ['operators', 'forkJoin', 'evaluate', 'streams'],
    nodes: [
      guideNote(GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'left',
        'evaluate',
        { x: col(1), y: row(-0.5) },
        {
          name: 'Left · 10',
          notes:
            'One-shot branch. ForkJoin uses the last (only) emission after this node completes.',
          config: {
            code: `async function main() {
  return 10
}`,
          },
        }
      ),
      node(
        'right',
        'evaluate',
        { x: col(1), y: row(0.5) },
        {
          name: 'Right · 20',
          notes: 'Second branch. Both must complete before ForkJoin emits.',
          config: {
            code: `async function main() {
  return 20
}`,
          },
        }
      ),
      node(
        'join',
        'opForkJoin',
        { x: col(2), y: 0 },
        {
          name: 'ForkJoin',
          notes: 'Waits for every wired input to complete, then emits [lastLeft, lastRight].',
          inputs: [{ name: 'in' }, { name: 'in2' }],
        }
      ),
      node(
        'log',
        'log',
        { x: col(3), y: 0 },
        {
          name: 'Log result',
          notes: '`{{inputs.in}}` is the joined array.',
          config: {
            message: 'ForkJoin (expect [10, 20]): {{inputs.in}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'left'),
      edge('e1', 'start', 'right'),
      edge('e2', 'left', 'join', 'stdout', 'in'),
      edge('e3', 'right', 'join', 'stdout', 'in2'),
      edge('e4', 'join', 'log'),
    ],
  })
}
