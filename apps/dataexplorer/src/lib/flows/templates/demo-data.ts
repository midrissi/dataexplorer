import { defaultPortsForType } from '../ports'
import { FLOW_SCHEMA_VERSION, type FlowDocument, type FlowNode } from '../types'

function node(
  id: string,
  type: FlowNode['type'],
  position: { x: number; y: number },
  data: Omit<FlowNode['data'], 'inputs' | 'outputs'> &
    Partial<Pick<FlowNode['data'], 'inputs' | 'outputs'>>
): FlowNode {
  const ports = defaultPortsForType(type)
  return {
    id,
    type,
    position,
    data: {
      ...data,
      inputs: data.inputs ?? ports.inputs,
      outputs: data.outputs ?? ports.outputs,
    },
  }
}

/**
 * Local-only demo seed: trusted-folder CSVs + evaluate + generate (REST create).
 * No 4D method / singleton calls — requires desktop/mobile trusted folders.
 */
export function createDemoDataFlow(): FlowDocument {
  const id = 'template-demo-data'
  const col = (i: number) => i * 280
  const row = (i: number) => i * 140

  const customerFields = {
    firstname: '{{$faker.person.firstName}}',
    lastname: '{{$faker.person.lastName}}',
    phone: '{{$faker.phone.number}}',
    mail: '{{$faker.internet.email}}',
    birthdate: '{{$faker.date.birthdate}}',
    address: '{{$faker.location.streetAddress}}',
  }

  const employeeFields = {
    firstname: '{{$faker.person.firstName}}',
    lastname: '{{$faker.person.lastName}}',
    phone: '{{$faker.phone.number}}',
    mail: '{{$faker.internet.email}}',
    birthdate: '{{$faker.date.birthdate}}',
  }

  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id,
    name: 'Demo data',
    description:
      'Local seed: read CSVs from trusted folder alias “seed”, then generate Customer/Employee rows via expressions (no server methods). Desktop/mobile only.',
    tags: ['template', 'seed', 'demo', 'local'],
    updatedAt: new Date().toISOString(),
    variables: [
      { key: 'customers', value: '25' },
      { key: 'employees', value: '10' },
    ],
    nodes: [
      node(
        'start',
        'manual',
        { x: col(0), y: 0 },
        {
          name: 'Start',
          config: {},
        }
      ),
      node(
        'hint',
        'note',
        { x: col(0), y: row(1) },
        {
          name: 'Setup',
          notes:
            'Add a trusted folder alias named “seed” pointing at your dataInit CSVs (firstnames.csv, lastnames.csv). Optional “photos” alias — enable the List photos block. Run on desktop/mobile; trusted files are unavailable in the web app.',
          config: {},
        }
      ),
      node(
        'params',
        'set',
        { x: col(1), y: 0 },
        {
          name: 'Counts',
          notes: 'Edit flow variables or override here before generate.',
          config: {
            assignments: [
              { key: 'customers', value: '{{vars.customers}}' },
              { key: 'employees', value: '{{vars.employees}}' },
            ],
          },
        }
      ),
      node(
        'listSeed',
        'file',
        { x: col(2), y: 0 },
        {
          name: 'List seed CSVs',
          notes: 'Trusted folder alias “seed” (CSV files).',
          config: {
            template: '{{$files.seed | ext:csv}}',
            mode: 'list',
          },
        }
      ),
      node(
        'readFirstnames',
        'file',
        { x: col(3), y: 0 },
        {
          name: 'Read firstnames.csv',
          config: {
            template: '{{$files.seed/firstnames.csv}}',
            mode: 'text',
          },
        }
      ),
      node(
        'readLastnames',
        'file',
        { x: col(4), y: 0 },
        {
          name: 'Read lastnames.csv',
          config: {
            template: '{{$files.seed/lastnames.csv}}',
            mode: 'text',
          },
        }
      ),
      node(
        'prep',
        'evaluate',
        { x: col(5), y: 0 },
        {
          name: 'Prep from files',
          notes: 'Parses CSV name lists and returns a small summary for the log.',
          config: {
            code: `const listing = Array.isArray(nodes.listSeed?.stdout)
  ? nodes.listSeed.stdout
  : Array.isArray(nodes.listSeed?.output?.[0])
    ? nodes.listSeed.output[0]
    : []
const firstPayload = nodes.readFirstnames?.stdout ?? nodes.readFirstnames?.output?.[0]
const lastPayload = nodes.readLastnames?.stdout ?? nodes.readLastnames?.output?.[0]
const firstText = typeof firstPayload === 'string' ? firstPayload : String(firstPayload?.text ?? '')
const lastText = typeof lastPayload === 'string' ? lastPayload : String(lastPayload?.text ?? '')
const firstnames = firstText.split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean)
const lastnames = lastText.split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean)
if (firstnames.length === 0) throw new Error('firstnames.csv is empty — check trusted folder alias “seed”')
if (lastnames.length === 0) throw new Error('lastnames.csv is empty — check trusted folder alias “seed”')
return {
  csvFiles: listing.length,
  firstnames: firstnames.length,
  lastnames: lastnames.length,
  sample: { firstname: firstnames[0], lastname: lastnames[0] },
}`,
          },
        }
      ),
      node(
        'genCustomers',
        'generate',
        { x: col(6), y: 0 },
        {
          name: 'Generate customers',
          notes: 'REST create with $faker expressions (local client, no 4D methods).',
          config: {
            dataClass: 'Customer',
            count: '{{vars.customers}}',
            fields: customerFields,
          },
        }
      ),
      node(
        'genEmployees',
        'generate',
        { x: col(7), y: 0 },
        {
          name: 'Generate employees',
          config: {
            dataClass: 'Employee',
            count: '{{vars.employees}}',
            fields: employeeFields,
          },
        }
      ),
      node(
        'listPhotos',
        'file',
        { x: col(7), y: row(1) },
        {
          name: 'List photos',
          notes: 'Optional trusted folder alias “photos”. Enable when configured.',
          disabled: true,
          config: {
            template: '{{$files.photos | ext:jpg}}',
            mode: 'list',
          },
        }
      ),
      node(
        'summary',
        'evaluate',
        { x: col(8), y: 0 },
        {
          name: 'Summary',
          config: {
            code: `const customers = nodes.genCustomers?.stdout ?? nodes.genCustomers?.output?.[0]
const employees = nodes.genEmployees?.stdout ?? nodes.genEmployees?.output?.[0]
const photosRaw = nodes.listPhotos?.stdout ?? nodes.listPhotos?.output?.[0]
const photos = Array.isArray(photosRaw) ? photosRaw : []
const prep = nodes.prep?.stdout ?? nodes.prep?.output?.[0]
return {
  prep,
  customersCreated: customers?.count ?? customers?.entities?.length ?? vars.customers,
  employeesCreated: employees?.count ?? employees?.entities?.length ?? vars.employees,
  photoFiles: photos.length,
}`,
          },
        }
      ),
      node(
        'done',
        'log',
        { x: col(9), y: 0 },
        {
          name: 'Done',
          config: {
            message: 'Local demo seed finished: {{inputs.in}}',
            level: 'info',
          },
        }
      ),
    ],
    edges: [
      { id: 'e0', source: 'start', target: 'params', sourceHandle: 'stdout', targetHandle: 'in' },
      {
        id: 'e1',
        source: 'params',
        target: 'listSeed',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e2',
        source: 'listSeed',
        target: 'readFirstnames',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e3',
        source: 'readFirstnames',
        target: 'readLastnames',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e4',
        source: 'readLastnames',
        target: 'prep',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e5',
        source: 'prep',
        target: 'genCustomers',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e6',
        source: 'genCustomers',
        target: 'genEmployees',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e7',
        source: 'genEmployees',
        target: 'summary',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      { id: 'e8', source: 'summary', target: 'done', sourceHandle: 'stdout', targetHandle: 'in' },
    ],
  }
}
