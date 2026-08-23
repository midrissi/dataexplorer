import { col, edge, flowDocument, guideNote, node, row } from './helpers'

const GUIDE = `# Evaluate & logic

Shows how **variables**, **evaluate** scripts, and **if** branches work together.

## What runs

1. **Set** — writes \`threshold\` into \`vars\` (templates: \`{{vars.threshold}}\`).
2. **Evaluate** — reads inbound value + vars, returns a small object \`{ score, pass }\`.
3. **If** — expression \`item.pass\` routes to the **true** or **false** output port.
4. **Log** — each branch logs a different message.

\`\`\`mermaid
flowchart LR
  Start --> Set
  Set --> Eval[Evaluate]
  Eval --> If{item.pass?}
  If -->|true| Ok[Log OK]
  If -->|false| No[Log fail]
\`\`\`

## Evaluate bindings

Inside \`async function main() { … }\` you can use:

| Binding | Meaning |
|--------|---------|
| \`item\` | Primary inbound value (or loop item) |
| \`inputs.in\` | Named input port \`in\` |
| \`vars\` | Flow variables from **Set** / earlier assigns |
| \`env\` | Active environment map |
| \`nodes.<id>\` | Prior node outputs |

Return any JSON-serializable value — it becomes the next block’s \`item\` / \`inputs.in\`.

## Resources

- [4D REST overview](https://developer.4d.com/docs/REST/overview) (when you later wire query results into evaluate)
- Inspector → select a block → **Notes** / config to edit expressions
`

/**
 * Teach Set → Evaluate → If branching with dual log sinks.
 */
export function createEvaluateLogicFlow() {
  return flowDocument({
    id: 'template-evaluate-logic',
    name: 'Evaluate & logic',
    description: 'Set variables, run an evaluate script, then branch with If (true / false ports).',
    tags: ['evaluate', 'logic', 'set', 'if'],
    variables: [{ key: 'demoScore', value: '75' }],
    nodes: [
      guideNote(GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'set',
        'set',
        { x: col(1), y: 0 },
        {
          name: 'Set threshold',
          notes:
            'Assignments merge into `vars` for the rest of the run. Flow-level variables (panel) are also available.',
          config: {
            assignments: [
              { key: 'threshold', value: '50' },
              { key: 'label', value: 'demo' },
            ],
          },
        }
      ),
      node(
        'score',
        'evaluate',
        { x: col(2), y: 0 },
        {
          name: 'Compute score',
          notes:
            'Reads `vars.demoScore` (flow variable) and `vars.threshold` (from Set). Change demoScore in the flow variables panel and re-run.',
          config: {
            code: `async function main() {
  const score = Number(vars.demoScore ?? 0)
  const threshold = Number(vars.threshold ?? 0)
  return {
    label: String(vars.label ?? ''),
    score,
    threshold,
    pass: score >= threshold,
  }
}`,
          },
        }
      ),
      node(
        'gate',
        'if',
        { x: col(3), y: 0 },
        {
          name: 'Pass?',
          notes:
            'Expression is evaluated like a mini script. Wire **true** and **false** ports separately — both can continue the graph.',
          inputs: [{ name: 'in' }],
          outputs: [{ name: 'true' }, { name: 'false' }, { name: 'error' }],
          config: { expression: 'Boolean(item?.pass)' },
        }
      ),
      node(
        'logOk',
        'log',
        { x: col(4), y: row(-0.5) },
        {
          name: 'Log pass',
          config: {
            message:
              'PASS · {{inputs.in.label}} scored {{inputs.in.score}} ≥ {{inputs.in.threshold}}',
            level: 'info',
          },
        }
      ),
      node(
        'logFail',
        'log',
        { x: col(4), y: row(0.5) },
        {
          name: 'Log fail',
          config: {
            message:
              'FAIL · {{inputs.in.label}} scored {{inputs.in.score}} < {{inputs.in.threshold}}',
            level: 'warn',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'set'),
      edge('e1', 'set', 'score'),
      edge('e2', 'score', 'gate'),
      edge('e3', 'gate', 'logOk', 'true', 'in'),
      edge('e4', 'gate', 'logFail', 'false', 'in'),
    ],
  })
}
