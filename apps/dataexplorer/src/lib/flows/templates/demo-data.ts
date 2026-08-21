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

const SETUP_NOTE = `Creates **Customer** and **Employee** rows over the **REST API** using \`$faker\` expressions.

Edit flow variables \`customers\` / \`employees\` (or the Counts block) before running. Does **not** call \`dataInitSingleton.generate\` or read trusted folders.`

/**
 * Demo seed via REST create (`generate` blocks + $faker).
 * No 4D singleton methods and no trusted-folder / CSV steps.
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
      'Create Customer/Employee rows via REST ($faker). No server singleton methods, no trusted folders.',
    tags: ['template', 'seed', 'demo', 'rest'],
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
        { x: col(0), y: row(1.4) },
        {
          name: 'Setup',
          notes: SETUP_NOTE,
          config: { text: SETUP_NOTE },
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
        'genCustomers',
        'generate',
        { x: col(2), y: 0 },
        {
          name: 'Generate customers',
          notes: 'REST create with $faker expressions.',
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
        { x: col(3), y: 0 },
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
        'summary',
        'evaluate',
        { x: col(4), y: 0 },
        {
          name: 'Summary',
          config: {
            code: `const customers = nodes.genCustomers?.stdout ?? nodes.genCustomers?.output?.[0]
const employees = nodes.genEmployees?.stdout ?? nodes.genEmployees?.output?.[0]
return {
  customersCreated: customers?.count ?? customers?.entities?.length ?? vars.customers,
  employeesCreated: employees?.count ?? employees?.entities?.length ?? vars.employees,
}`,
          },
        }
      ),
      node(
        'done',
        'log',
        { x: col(5), y: 0 },
        {
          name: 'Done',
          config: {
            message: 'REST demo seed finished: {{inputs.in}}',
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
        target: 'genCustomers',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e2',
        source: 'genCustomers',
        target: 'genEmployees',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      {
        id: 'e3',
        source: 'genEmployees',
        target: 'summary',
        sourceHandle: 'stdout',
        targetHandle: 'in',
      },
      { id: 'e4', source: 'summary', target: 'done', sourceHandle: 'stdout', targetHandle: 'in' },
    ],
  }
}
