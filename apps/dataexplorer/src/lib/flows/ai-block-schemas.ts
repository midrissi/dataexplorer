/**
 * Config schemas for Flows AI (`@flows/blocks`).
 * Keep recipes short; operators fall back to defaultConfig from the registry.
 */

export type FlowBlockConfigSchema = {
  /** Short shape / recipe the model should emit. */
  recipe: string
  /** Example config object. */
  example?: Record<string, unknown>
  /** Ports the model should wire (beyond default in/stdout). */
  ports?: string
  /** Extra notes. */
  notes?: string[]
  /**
   * Map mistaken AI keys onto real config keys (applied when the target is empty).
   * Unknown keys are stripped using defaultConfig + example + allowedKeys.
   */
  keyAliases?: Record<string, string>
  /** Extra keys allowed beyond defaultConfig / example (open-ended configs). */
  allowedKeys?: string[]
  /**
   * When true, do not strip unknown top-level keys (HTTP client, method args, etc.).
   * Prefer closed configs so invented fields like for.from/to are dropped.
   */
  openConfig?: boolean
}

/** Hand-authored schemas for blocks where defaultConfig alone is misleading. */
export const FLOW_BLOCK_CONFIG_SCHEMAS: Record<string, FlowBlockConfigSchema> = {
  purge: {
    recipe:
      '{ mode: "all"|"query"|"entitySet", dataClasses: string[], filter?, entitySetId? }. Prefer ONE purge with multiple dataClasses.',
    example: {
      mode: 'all',
      dataClasses: ['ChildClass', 'ParentClass'],
      filter: '',
      entitySetId: '',
    },
    ports: 'One output port per dataclass name. Wire any of them → next.in.',
    notes: [
      'mode "all" = Full dataclass (wipe every entity in each selected class).',
      'mode "query" requires a non-empty 4D REST filter.',
      'mode "entitySet" requires entitySetId and a single dataclass.',
      'Never use mode "query" with an empty filter.',
      'Do not create one purge node per dataclass when wiping several — use dataClasses: ["A","B"].',
      'Names in examples are placeholders — use @flows/dataclasses.',
    ],
  },
  query: {
    recipe: '{ queries: [{ port?, dataClass, filter, top }] }',
    example: {
      queries: [{ port: '', dataClass: 'SomeClass', filter: 'attr begin "M"', top: 100 }],
    },
    keyAliases: { limit: 'top' },
    allowedKeys: ['queries', 'dataClass', 'filter', 'top', 'limit'],
    ports: 'Emits on a port named after dataClass (or port). Connect with that sourceHandle.',
    notes: ['Call @flows/dataclasses first. filter is a 4D REST string, not JSON.'],
  },
  create: {
    recipe: '{ dataClass, fields: { [attr]: template|value }, count? } or { dataClass, entities }',
    example: {
      dataClass: 'ChildClass',
      fields: {
        parentFkAttr: '{{item.__KEY}}',
        someAttr: '{{item.someAttr}}',
        login: '{{$faker.internet.username}}',
      },
      count: 1,
    },
    notes: [
      'Field keys = catalog attribute names only (examples are placeholders).',
      'Do not put create on for.item for bulk rows — use generate (and zip / repeatEach for N per parent).',
      'for+create is only for rare per-row side effects the user explicitly wants (not seeding).',
      'For bulk random FK from another class, use generate + {{$pick|from:ds.<Parent>.<PkAttr>}} — no for.',
      'Use {{item.<attr>}} — never {{$item…}}.',
    ],
  },
  generate: {
    recipe:
      '{ dataClass, fields: { [every writable attr]: "{{$faker…}}" | "{{$pick|from:ds.Class.Attr}}" }, count?, zip?: [{ field, from, attr? }] }. Fill ALL suggestedTemplate attrs from @flows/dataclasses.',
    example: {
      dataClass: 'ChildClass',
      fields: {
        parentFkAttr: '{{$pick|from:ds.ParentClass.ID}}',
        mail: '{{$faker.internet.email}}',
        firstname: '{{$faker.person.firstName}}',
      },
      count: 100,
    },
    notes: [
      'Call @flows/dataclasses first and copy every attribute that has suggestedTemplate.',
      'Sequential parent FK (N children per parent): generate parents → repeatEach → generate children with zip field/from (not $pick).',
      'Random parent FK: {{$pick|from:ds.<Parent>.<PkAttr>}}. Do NOT invent a for-loop for that.',
      'Wire parent generate → this generate so $pick can load values, or zip from nodes.<id>.stdout.entities.',
      'Skip primary key, autosequence, readOnly, relation objects.',
      'Image → {{$faker.image.personPortrait}}; logo → {{$faker.company.logo}}; date/birthdate → {{$faker.date.birthdate}}.',
    ],
  },
  update: {
    recipe: '{ dataClass, key, fields }',
    example: {
      dataClass: 'SomeClass',
      key: '{{item.__KEY}}',
      fields: { someAttr: '{{$faker.phone.number}}' },
    },
  },
  for: {
    recipe:
      '{ source } — "" when iterating wired `in`; number/"N" for length-N (values 0..N-1); or JSON array. Never from/to/count as separate fields.',
    example: { source: '10' },
    keyAliases: {
      to: 'source',
      count: 'source',
      n: 'source',
      times: 'source',
      length: 'source',
      size: 'source',
    },
    ports:
      'item / index / items during loop; done after. Wire item → log / HTTP / opTake — not create/generate for bulk rows.',
    notes: [
      'Never put create/log inside config.body.',
      'Count 1..N literally: source: "[1,2,…,N]" or log {{index}}+1 with source "N".',
      'Do not use for to insert entities — use generate, or generate + zip / repeatEach for N children per parent.',
      'Do not use for just to randomize FKs — use {{$pick|from:ds.<Class>.<Attr>}} on generate.',
      'For “first N created”: for → opTake → log.',
    ],
  },
  opMap: {
    recipe: '{ expression } — RxJS map; `item` is the current emission.',
    example: { expression: 'item' },
    notes: ['Prefer over hand-written evaluate loops for per-item transforms.'],
  },
  opFilter: {
    recipe: '{ expression } — keep when truthy.',
    example: { expression: 'Boolean(item)' },
  },
  opConcatMap: {
    recipe: '{ expression } — flatten arrays in order (like concatMap + from).',
    example: { expression: 'Array.isArray(item) ? item : [item]' },
    notes: [
      'Use to fan out an array emission; prefer this over a for when the input is already an array.',
    ],
  },
  delay: {
    recipe: '{ ms }',
    example: { ms: 500 },
    keyAliases: { delay: 'ms', seconds: 'ms', timeout: 'ms' },
  },
  repeatEach: {
    recipe:
      '{ count } — inbound list (wired in). Repeats each parent N times; stdout is the flattened list. Resolve count per parent (faker templates re-roll).',
    example: { count: '{{$faker.number.int | between:10,50}}' },
    notes: [
      'CPU-only. Do not put create inside for/opConcatMap — generate zip after this instead.',
      'Wire generate companies → repeatEach → generate staff addresses / employees.',
    ],
  },
  inject: {
    recipe:
      '{ payloadType: "string"|"number"|"boolean"|"date"|"json"|"timestamp", payload?, delayMs? }. Source — no input port; fires when the run starts.',
    example: { payloadType: 'string', payload: 'hello', delayMs: 0 },
    ports: 'stdout only (no in). Wire stdout → next.in.',
    notes: [
      'payloadType timestamp ignores payload and emits Date.now() (ms).',
      'JSON payload is parsed; templates in payload resolve first.',
      'date payload is YYYY-MM-DD (same picker as Method Executor).',
      'For a random number use payloadType number with {{$faker.number.int | between:min,max}} — there is no random block.',
    ],
  },
  interval: {
    recipe:
      '{ ms, count?, immediate? }. Source — emits { counter, timestamp } every ms (timestamp = Date.now()). count 0 = until Stop.',
    example: { ms: 1000, count: 5, immediate: false },
    ports: 'stdout only (no in). Wire stdout → next.in (e.g. take / log).',
    notes: ['Always set count in generated flows so the run can complete.'],
  },
  timestamp: {
    recipe: '{ format: "epoch"|"unix"|"iso" }. Source — current time once at start.',
    example: { format: 'epoch' },
    ports: 'stdout only (no in).',
  },
  opTake: {
    recipe: '{ count } — complete after N items (e.g. log first 5 created).',
    example: { count: 5 },
    keyAliases: { n: 'count', limit: 'count', take: 'count', top: 'count' },
  },
  opSkip: {
    recipe: '{ count }',
    example: { count: 1 },
    keyAliases: { n: 'count', limit: 'count', skip: 'count' },
  },
  opToArray: {
    recipe: '{} — buffer until complete, emit one array.',
    example: {},
  },
  opForkJoin: {
    recipe:
      '{} — wait for connected inputs then emit once. Only wire ports you use (default in + in2). Then timing → End.',
    example: {},
    ports: 'Wire each branch → in / in2. Add in3 only if needed.',
  },
  end: {
    recipe: 'Fixed terminator — do not insert or remove. Wire the last block into End.',
    example: {},
    ports: 'in only (no outputs).',
  },
  log: {
    recipe: '{ message, level? }',
    example: { message: '{{inputs.in}}', level: 'info' },
  },
  set: {
    recipe: '{ assignments: [{ key, value }] }',
    example: { assignments: [{ key: 'myVar', value: '{{inputs.in}}' }] },
    allowedKeys: ['assignments', 'value'],
  },
  http: {
    recipe: '{ method, path, …HTTP client fields }',
    example: { method: 'GET', path: '/rest/$info' },
    openConfig: true,
  },
  if: {
    recipe: '{ expression }',
    example: { expression: 'Boolean(inputs.in)' },
    ports: 'true / false branch outputs.',
  },
  evaluate: {
    recipe: '{ code } — JS expression/module; use inputs.in / vars / nodes.',
    example: { code: 'return inputs.in' },
    openConfig: true,
  },
  file: {
    recipe: '{ template, mode? }',
    example: { template: '{{$files.alias}}', mode: 'list' },
  },
  method: {
    recipe: '{ scope, methodName, arguments }',
    example: { scope: 'singleton', methodName: '', arguments: [] },
    openConfig: true,
  },
  timing: {
    recipe: '{ title? } — logs a timeline of block durations.',
    example: { title: 'Timing' },
  },
  ai: {
    recipe: '{ prompt, … } — LLM call; templates resolve before send.',
    example: { prompt: '{{inputs.in}}' },
    openConfig: true,
  },
  note: {
    recipe: '{ text } — documentation only; do not wire into the run graph.',
    example: { text: '' },
  },
  csv: {
    recipe: '{ imports: [{ port?, dataClass, template, skipIfNotEmpty? }] }',
    example: {
      imports: [
        {
          port: '',
          dataClass: 'SomeClass',
          template: '{{$files.alias/file.csv}}',
          skipIfNotEmpty: false,
        },
      ],
    },
    openConfig: true,
  },
}

export function getFlowBlockConfigSchema(
  type: string,
  defaultConfig: Record<string, unknown>
): FlowBlockConfigSchema {
  const authored = FLOW_BLOCK_CONFIG_SCHEMAS[type]
  if (authored) return authored
  const keys = Object.keys(defaultConfig)
  return {
    recipe:
      keys.length > 0
        ? `Operator/config keys: ${keys.join(', ')}. Use defaultConfig as the shape.`
        : 'No config fields (pass-through operator).',
    example: defaultConfig,
    notes: [
      'RxJS-style operator: wire stdout→in unless multi-input (then add input ports).',
      'Call @flows/blocks with type for this block’s defaultConfig.',
      'Only emit keys from defaultConfig — never invent fields.',
    ],
  }
}

/** Keys the model may set for this block (defaultConfig ∪ example ∪ allowedKeys). */
export function getFlowBlockConfigAllowlist(
  type: string,
  defaultConfig: Record<string, unknown>
): Set<string> | null {
  const schema = getFlowBlockConfigSchema(type, defaultConfig)
  const keys = new Set<string>([
    ...Object.keys(defaultConfig),
    ...(schema.example ? Object.keys(schema.example) : []),
    ...(schema.allowedKeys ?? []),
  ])
  return keys.size > 0 ? keys : null
}
