import { col, edge, flowDocument, node, note, row } from './helpers'

const GUIDE = `# HTTP · Ping \\$info

Calls the connected server’s **\`GET /rest/$info\`** endpoint — session cache, entity sets, privileges.

## What runs

1. **HTTP** — uses the current connection (\`targetMode: current\`).
2. **Log** — prints status + a short body preview via templates.

\`\`\`mermaid
flowchart LR
  Start --> Http["GET /rest/$info"]
  Http --> Log
\`\`\`

## Templates on HTTP output

After the request, downstream blocks can read:

- \`{{inputs.in.status}}\` — HTTP status
- \`{{inputs.in.body}}\` — parsed JSON when possible
- \`{{nodes.http.stdout.status}}\` — same via node id

## Customize

- Switch path to \`/rest/$catalog/$all\` or a dataclass URL.
- Set method / headers / body in the inspector (supports env templates).
- Add an **If** on \`inputs.in.status === 200\` for error handling.

## Resources

- [4D REST \\$info](https://developer.4d.com/docs/REST/info)
- [4D REST overview](https://developer.4d.com/docs/REST/overview)
- In-app: **HTTP Client** tab for ad-hoc calls with the same connection
`

/**
 * Teach HTTP against the current REST server ($info).
 */
export function createHttpInfoFlow() {
  return flowDocument({
    id: 'template-http-info',
    name: 'HTTP · Ping $info',
    description: 'GET /rest/$info on the current server and log status + body.',
    tags: ['http', 'rest'],
    nodes: [
      note('guide', { x: col(0), y: row(-1.5) }, GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'http',
        'http',
        { x: col(1), y: 0 },
        {
          name: 'GET $info',
          notes:
            '`targetMode: current` reuses the Data Explorer connection (base URL, access key, cookies).',
          config: { method: 'GET', path: '/rest/$info', targetMode: 'current' },
        }
      ),
      node(
        'log',
        'log',
        { x: col(2), y: 0 },
        {
          name: 'Log response',
          notes: 'Templates resolve against the HTTP result wired into `in`.',
          config: {
            message: '$info → HTTP {{inputs.in.status}} · {{inputs.in.body}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [edge('e0', 'start', 'http'), edge('e1', 'http', 'log')],
  })
}

/** @deprecated Prefer createHttpInfoFlow */
export function createPingInfoFlow() {
  return createHttpInfoFlow()
}
