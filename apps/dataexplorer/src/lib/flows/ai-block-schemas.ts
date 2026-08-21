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
      dataClasses: ['Employee', 'User'],
      filter: '',
      entitySetId: '',
    },
    ports: 'One output port per dataclass name (e.g. Employee, User). Wire any of them → next.in.',
    notes: [
      'mode "all" = Full dataclass (wipe every entity in each selected class).',
      'mode "query" requires a non-empty 4D REST filter.',
      'mode "entitySet" requires entitySetId and a single dataclass.',
      'Never use mode "query" with an empty filter.',
      'Do not create one purge node per dataclass when wiping several — use dataClasses: ["A","B"].',
    ],
  },
  query: {
    recipe: '{ queries: [{ port?, dataClass, filter, top }] }',
    example: {
      queries: [{ port: '', dataClass: 'Employee', filter: 'firstname begin "M"', top: 100 }],
    },
    ports: 'Emits on a port named after dataClass (or port). Connect with that sourceHandle.',
    notes: ['Call @flows/dataclasses first. filter is a 4D REST string, not JSON.'],
  },
  create: {
    recipe: '{ dataClass, fields: { [attr]: template|value }, count? } or { dataClass, entities }',
    example: {
      dataClass: 'User',
      fields: {
        ID_employee: '{{item.__KEY}}',
        mail: '{{item.mail}}',
        login: '{{$faker.internet.username}}',
        password: '{{$faker.internet.password}}',
      },
      count: 1,
    },
    notes: [
      'Field keys = catalog attribute names only.',
      'Inside a for over Employee (or any parent): MUST set the FK from @flows/dataclasses relations[] (e.g. ID_employee → {{item.__KEY}}). Do not use email as the link.',
      'Also fill every attribute with suggestedTemplate — not only mail.',
      'Use {{item.mail}} / {{item.__KEY}} — never {{$item…}}.',
    ],
  },
  generate: {
    recipe:
      '{ dataClass, fields: { [every writable attr]: "{{$faker…}}" }, count }. Fill ALL suggestedTemplate attrs from @flows/dataclasses — not only name/email.',
    example: {
      dataClass: 'Employee',
      fields: {
        firstname: '{{$faker.person.firstName}}',
        lastname: '{{$faker.person.lastName}}',
        mail: '{{$faker.internet.email}}',
        phone: '{{$faker.phone.number}}',
        photo: '{{$faker.image.personPortrait}}',
        birthdate: '{{$faker.date.birthdate}}',
      },
      count: 100,
    },
    notes: [
      'Call @flows/dataclasses first and copy every attribute that has suggestedTemplate.',
      'Skip primary key, autosequence, readOnly, relations, and FK longs like ID_agency.',
      'Image → {{$faker.image.personPortrait}}; date/birthdate → {{$faker.date.birthdate}}.',
    ],
  },
  update: {
    recipe: '{ dataClass, key, fields }',
    example: {
      dataClass: 'Employee',
      key: '{{item.__KEY}}',
      fields: { phone: '{{$faker.phone.number}}' },
    },
  },
  for: {
    recipe: '{ source: "" } when wired; body = separate canvas nodes (no nested body).',
    example: { source: '' },
    ports: 'item / index / items during loop; done after. Wire item → body.in.',
    notes: ['Never put create/log inside config.body. Never {{nodes.<id>.in}} as source.'],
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
          dataClass: 'Employee',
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
