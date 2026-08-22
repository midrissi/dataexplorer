import { col, edge, flowDocument, guideNote, node } from './helpers'

const GUIDE = `# Query data (REST)

Minimal **read** path against the connected 4D Server.

## What runs

1. **Set** — writes \`dataClass\` and \`top\` into \`vars\`.
2. **Query** — \`GET /rest/{DataClass}\` with \`$top\` (and optional \`$filter\`).
3. **Evaluate** — derives \`count\` / keys from the page payload.
4. **Log** — prints a short summary using templates.

\`\`\`mermaid
flowchart LR
  Start --> Set
  Set --> Query[Query Employee]
  Query --> Eval[Evaluate summary]
  Eval --> Log
\`\`\`

## Query result shape

The block output typically looks like:

\`\`\`json
{
  "__COUNT": 42,
  "__FIRST": 0,
  "__SENT": 10,
  "entities": [ { "__KEY": "1", … }, … ]
}
\`\`\`

Use \`{{inputs.in.__COUNT}}\` or evaluate \`item.entities\` for downstream Create / For / operators.

## Customize

- Change **dataClass** / **top** on the Set block (or the flow variables panel).
- Add a filter, e.g. \`name = :1\` with params in the inspector.
- Add a second Query + **ForkJoin** to load two classes in parallel.

## Resources

- [4D REST overview](https://developer.4d.com/docs/REST/overview)
- [\\$filter](https://developer.4d.com/docs/REST/filter) · [\\$orderby](https://developer.4d.com/docs/REST/orderby) · [\\$top / \\$skip](https://developer.4d.com/docs/REST/skip)
`

/**
 * Teach Set vars → REST query → evaluate summary → log.
 */
export function createQueryDataFlow() {
  return flowDocument({
    id: 'template-query-data',
    name: 'Query data',
    description: 'Set vars, REST query a dataclass, summarize the page, then log the result.',
    tags: ['query', 'data', 'rest', 'evaluate', 'set'],
    nodes: [
      guideNote(GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'set',
        'set',
        { x: col(1), y: 0 },
        {
          name: 'Set query vars',
          notes:
            'Assignments merge into `vars`. Query reads `{{vars.dataClass}}` and `{{vars.top}}`.',
          config: {
            assignments: [
              { key: 'dataClass', value: 'Employee' },
              { key: 'top', value: '10' },
            ],
          },
        }
      ),
      node(
        'query',
        'query',
        { x: col(2), y: 0 },
        {
          name: 'List entities',
          notes:
            'Uses vars from Set. Change dataClass to a class that exists on your server. Output stays on `stdout` so the next block stays wired.',
          config: {
            queries: [
              {
                port: 'stdout',
                dataClass: '{{vars.dataClass}}',
                filter: '',
                top: '{{vars.top}}',
              },
            ],
          },
        }
      ),
      node(
        'summary',
        'evaluate',
        { x: col(3), y: 0 },
        {
          name: 'Summarize page',
          notes: '`item` is the query page. Keys listed here match the fetched `$top` page.',
          config: {
            code: `async function main() {
  const page = item && typeof item === 'object' ? item : {}
  const entities = Array.isArray(page.entities) ? page.entities : []
  return {
    dataClass: String(vars.dataClass ?? ''),
    reportedCount: page.__COUNT ?? null,
    fetched: entities.length,
    keys: entities.map((e) => e?.__KEY ?? e?.id ?? null),
  }
}`,
          },
        }
      ),
      node(
        'log',
        'log',
        { x: col(4), y: 0 },
        {
          name: 'Log summary',
          config: {
            message:
              'Query {{inputs.in.dataClass}}: fetched {{inputs.in.fetched}} (count {{inputs.in.reportedCount}}) keys={{inputs.in.keys}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'set'),
      edge('e1', 'set', 'query'),
      edge('e2', 'query', 'summary'),
      edge('e3', 'summary', 'log'),
    ],
  })
}
