import { col, edge, flowDocument, node, note, row } from './helpers'

const GUIDE = `# Query data (REST)

Minimal **read** path against the connected 4D Server.

## What runs

1. **Query** — \`GET /rest/{DataClass}\` with \`$top\` (and optional \`$filter\`).
2. **Evaluate** — derives \`count\` / sample keys from the page payload.
3. **Log** — prints a short summary using templates.

\`\`\`mermaid
flowchart LR
  Start --> Query["Query Employee\\n$top=5"]
  Query --> Eval[Evaluate summary]
  Eval --> Log
\`\`\`

## Query result shape

The block output typically looks like:

\`\`\`json
{
  "__COUNT": 42,
  "__FIRST": 0,
  "__SENT": 5,
  "entities": [ { "__KEY": "1", … }, … ]
}
\`\`\`

Use \`{{inputs.in.__COUNT}}\` or evaluate \`item.entities\` for downstream Create / For / operators.

## Customize

- Change **dataClass** to any catalog class on your base.
- Add a filter, e.g. \`name = :1\` with params in the inspector.
- Add a second Query + **ForkJoin** to load two classes in parallel.

## Resources

- [4D REST overview](https://developer.4d.com/docs/REST/overview)
- [\\$filter](https://developer.4d.com/docs/REST/filter) · [\\$orderby](https://developer.4d.com/docs/REST/orderby) · [\\$top / \\$skip](https://developer.4d.com/docs/REST/skip)
`

/**
 * Teach REST query → evaluate summary → log.
 */
export function createQueryDataFlow() {
  return flowDocument({
    id: 'template-query-data',
    name: 'Query data',
    description: 'REST query a dataclass, summarize the page in Evaluate, then log the result.',
    tags: ['query', 'data', 'rest', 'evaluate'],
    variables: [
      { key: 'dataClass', value: 'Employee' },
      { key: 'top', value: '5' },
    ],
    nodes: [
      note('guide', { x: col(0), y: row(-1.7) }, GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'query',
        'query',
        { x: col(1), y: 0 },
        {
          name: 'List entities',
          notes:
            'Uses flow variables `dataClass` and `top`. Point them at a class that exists on your server.',
          config: {
            queries: [
              {
                port: '',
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
        { x: col(2), y: 0 },
        {
          name: 'Summarize page',
          notes: '`item` is the query page object. Keep summaries small for the log.',
          config: {
            code: `async function main() {
  const page = item && typeof item === 'object' ? item : {}
  const entities = Array.isArray(page.entities) ? page.entities : []
  return {
    dataClass: String(vars.dataClass ?? ''),
    reportedCount: page.__COUNT ?? null,
    fetched: entities.length,
    sampleKeys: entities.slice(0, 3).map((e) => e?.__KEY ?? e?.id ?? null),
  }
}`,
          },
        }
      ),
      node(
        'log',
        'log',
        { x: col(3), y: 0 },
        {
          name: 'Log summary',
          config: {
            message:
              'Query {{inputs.in.dataClass}}: fetched {{inputs.in.fetched}} (count {{inputs.in.reportedCount}}) keys={{inputs.in.sampleKeys}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'query'),
      edge('e1', 'query', 'summary'),
      edge('e2', 'summary', 'log'),
    ],
  })
}
