import { col, edge, flowDocument, node, note, row } from './helpers'

const GUIDE = `# Trusted files

Desktop / mobile only. Lists entries from a **trusted folder** alias via \`{{$files…}}\` templates.

## Prerequisites

1. Open **Settings → Trusted folders** (or the Files command).
2. Add a folder with alias \`photos\` (or change the flow variable \`folderAlias\`).
3. Run this flow from the **desktop or mobile** app (web cannot read local disks).

## What runs

1. **File (list)** — \`files.list\` on \`{{$files.<alias>}}\`.
2. **Evaluate** — counts files vs folders from the listing.
3. **Log** — prints the summary.

\`\`\`mermaid
flowchart LR
  Start --> File["File · list\\n{{$files.alias}}"]
  File --> Eval[Evaluate counts]
  Eval --> Log
\`\`\`

## Template forms

| Template | Meaning |
|----------|---------|
| \`{{$files.photos}}\` | Random file in the alias root |
| \`{{$files.photos/cat.jpg}}\` | Specific relative path |
| \`{{$files.photos/**/*.png}}\` | Glob (when resolving a single file) |

**List mode** uses the alias (or folder path) and returns \`{ name, kind, … }[]\`.

## Next steps

- Switch File **mode** to \`text\` / \`json\` / \`bytes\` to load one file for HTTP body or Evaluate.
- Use the same templates on **Create** image fields (uploads via \`$upload\`).

## Resources

- Product guide: [Trusted folders](/guide/trusted-folders) (in-app docs)
- [Environments · \\$files](/guide/environments)
- [4D REST \\$upload](https://developer.4d.com/docs/REST/upload)
`

/**
 * Teach trusted-folder listing (desktop/mobile).
 */
export function createFilesFlow() {
  return flowDocument({
    id: 'template-files',
    name: 'Trusted files',
    description:
      'List a trusted-folder alias with the File block, summarize in Evaluate, log the counts (desktop/mobile).',
    tags: ['files', 'trusted-folders', 'evaluate'],
    nodes: [
      note('guide', { x: col(0), y: row(-1.8) }, GUIDE),
      node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start' }),
      node(
        'list',
        'file',
        { x: col(1), y: 0 },
        {
          name: 'List folder',
          notes:
            'Mode `list` calls files.list on `{{$files.photos}}`. Rename the alias in the File block if your trusted folder differs.',
          config: {
            template: '{{$files.photos}}',
            mode: 'list',
          },
        }
      ),
      node(
        'summary',
        'evaluate',
        { x: col(2), y: 0 },
        {
          name: 'Count entries',
          notes: 'Listing items usually have `kind: "file" | "directory"`.',
          config: {
            code: `async function main() {
  const entries = Array.isArray(item) ? item : []
  const files = entries.filter((e) => e && e.kind === 'file')
  const dirs = entries.filter((e) => e && e.kind === 'directory')
  return {
    total: entries.length,
    files: files.length,
    directories: dirs.length,
    sample: files.slice(0, 5).map((f) => f.name),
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
          name: 'Log listing',
          config: {
            message:
              'Trusted folder: {{inputs.in.files}} files, {{inputs.in.directories}} dirs · sample={{inputs.in.sample}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      edge('e0', 'start', 'list'),
      edge('e1', 'list', 'summary'),
      edge('e2', 'summary', 'log'),
    ],
  })
}
