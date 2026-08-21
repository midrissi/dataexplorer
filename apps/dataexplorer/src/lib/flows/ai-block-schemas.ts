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
      'Use create+for+{{item.__KEY}} ONLY when the user asks for one row per parent (“for each”).',
      'For bulk random FK from another class, use generate + {{$pick|from:ds.<Parent>.<PkAttr>}} — no for.',
      'Use {{item.<attr>}} — never {{$item…}}.',
    ],
  },
  generate: {
    recipe:
      '{ dataClass, fields: { [every writable attr]: "{{$faker…}}" | "{{$pick|from:ds.Class.Attr}}" }, count }. Fill ALL suggestedTemplate attrs from @flows/dataclasses.',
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
      'Random parent FK: {{$pick|from:ds.<Parent>.<PkAttr>}}. Do NOT invent a for-loop for that.',
      'Wire parent generate → this generate so $pick can load values.',
      'Skip primary key, autosequence, readOnly, relation objects.',
      'Image → {{$faker.image.personPortrait}}; date/birthdate → {{$faker.date.birthdate}}.',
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
      '{ source: "" } when wired — expands entity selections. ONLY for explicit “for each / one per row”. Random FKs use generate + $pick, not for.',
    example: { source: '' },
    ports: 'item / index / items during loop; done after. Wire item → opTake / create / log.',
    notes: [
      'Never put create/log inside config.body.',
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
  opTake: {
    recipe: '{ count } — complete after N items (e.g. log first 5 created).',
    example: { count: 5 },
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
  },
  http: {
    recipe: '{ method, path, …HTTP client fields }',
    example: { method: 'GET', path: '/rest/$info' },
  },
  if: {
    recipe: '{ expression }',
    example: { expression: 'Boolean(inputs.in)' },
    ports: 'true / false branch outputs.',
  },
  delay: {
    recipe: '{ ms }',
    example: { ms: 500 },
  },
  evaluate: {
    recipe: '{ code } — JS expression/module; use inputs.in / vars / nodes.',
    example: { code: 'return inputs.in' },
  },
  file: {
    recipe: '{ template, mode? }',
    example: { template: '{{$files.alias}}', mode: 'list' },
  },
  method: {
    recipe: '{ scope, methodName, arguments }',
    example: { scope: 'singleton', methodName: '', arguments: [] },
  },
  timing: {
    recipe: '{ title? } — logs a timeline of block durations.',
    example: { title: 'Timing' },
  },
  ai: {
    recipe: '{ prompt, … } — LLM call; templates resolve before send.',
    example: { prompt: '{{inputs.in}}' },
  },
  note: {
    recipe: '{ text } — documentation only; do not wire into the run graph.',
    example: { text: '' },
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
    ],
  }
}
