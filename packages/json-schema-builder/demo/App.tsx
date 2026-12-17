import { useState } from 'react'
import {
  copySchemaPlugin,
  type JSONSchemaRoot,
  SchemaBuilder,
  testSchemaPlugin,
} from '../src/index'

const initialSchema: JSONSchemaRoot = {
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Display name' },
    count: { type: 'integer', minimum: 0 },
  },
  required: ['name'],
  $defs: {},
}

const plugins = [testSchemaPlugin, copySchemaPlugin]

export default function App() {
  const [schema, setSchema] = useState<JSONSchemaRoot | import('../src/types').JSONSchema>(
    initialSchema
  )

  return (
    <div className="bg-muted/30 text-foreground flex min-h-screen flex-col">
      <header className="border-border/50 bg-card/80 shrink-0 border-b px-6 py-5 shadow-sm backdrop-blur-sm">
        <h1 className="text-foreground text-xl font-semibold tracking-tight">
          JSON Schema Builder
        </h1>
        <p className="text-muted-foreground mt-1 max-w-2xl text-sm">
          Choose the root type, edit properties, convert blocks to definitions, and use the View
          JSON and Copy schema plugins.
        </p>
      </header>
      <main className="min-h-0 flex-1 p-5">
        <div className="border-border/60 bg-card mx-auto max-w-[1600px] rounded-xl border shadow-sm">
          <SchemaBuilder value={schema} onChange={setSchema} plugins={plugins} />
        </div>
      </main>
    </div>
  )
}
