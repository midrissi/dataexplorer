import { csvOutputPorts } from '../csv-config'
import { defaultPortsForType, withErrorOutputPort } from '../ports'
import { purgeOutputPorts } from '../purge-config'
import { queryOutputPorts } from '../query-config'
import {
  type CsvImportConfig,
  FLOW_SCHEMA_VERSION,
  type FlowDocument,
  type FlowNode,
  type FlowPort,
  type PurgeConfig,
  type QueryConfig,
} from '../types'

function node(
  id: string,
  type: FlowNode['type'],
  position: { x: number; y: number },
  data: Omit<FlowNode['data'], 'inputs' | 'outputs'> &
    Partial<Pick<FlowNode['data'], 'inputs' | 'outputs'>>
): FlowNode {
  const ports = defaultPortsForType(type)
  let outputs = data.outputs ?? ports.outputs
  if (type === 'csv') outputs = csvOutputPorts(data.config as CsvImportConfig)
  if (type === 'query') outputs = queryOutputPorts(data.config as QueryConfig)
  if (type === 'purge') outputs = purgeOutputPorts(data.config as PurgeConfig)
  if (type !== 'note') outputs = withErrorOutputPort(outputs)
  return {
    id,
    type,
    position,
    data: {
      ...data,
      inputs: data.inputs ?? ports.inputs,
      outputs,
    },
  }
}

function edge(
  id: string,
  source: string,
  target: string,
  sourceHandle = 'stdout',
  targetHandle = 'in'
) {
  return { id, source, target, sourceHandle, targetHandle }
}

function forkJoinPorts(count: number): { inputs: FlowPort[]; outputs: FlowPort[] } {
  return {
    inputs: Array.from({ length: count }, (_, i) => ({
      name: i === 0 ? 'in' : `in${i + 1}`,
    })),
    outputs: [{ name: 'stdout' }],
  }
}

/** Same drop order as dataInitSingleton.tablesToDrop. */
const TABLES_TO_DROP = [
  'CategoryAgency',
  'CategoryCar',
  'DefectCategory',
  'DefectiveElement',
  'Department',
  'OptionCategory',
  'Region',
  'Status',
  'OptionAvailable',
  'Color',
  'CarModel',
  'Agency',
  'Employee',
  'Customer',
  'Car',
  'Reservation',
  'Inventory',
  'Defect',
  'ChosenOptions',
] as const

/** Catalog CSVs under trusted folder alias `dataInit` (import order matters for $rel_). */
const CATALOG_IMPORTS: Array<{ dataClass: string; file: string }> = [
  { dataClass: 'CategoryAgency', file: 'CategoryAgency.csv' },
  { dataClass: 'Region', file: 'Region.csv' },
  { dataClass: 'Department', file: 'Department.csv' },
  { dataClass: 'Agency', file: 'Agency.csv' },
  { dataClass: 'CategoryCar', file: 'CategoryCar.csv' },
  { dataClass: 'DefectCategory', file: 'DefectCategory.csv' },
  { dataClass: 'DefectiveElement', file: 'DefectiveElement.csv' },
  { dataClass: 'OptionCategory', file: 'CategoryOption.csv' },
  { dataClass: 'Status', file: 'Status.csv' },
  { dataClass: 'OptionAvailable', file: 'OptionAvailable.csv' },
  { dataClass: 'Color', file: 'Colors.csv' },
  { dataClass: 'CarModel', file: 'CarModel.csv' },
]

const SETUP_NOTE = `REST seed mirroring \`dataInitSingleton.generateData\` **without** the singleton.

### Trusted folder
1. Alias **\`dataInit\`** (var \`seedFolder\`) → CSVs from \`apps/base/Resources/dataInit\`.
2. Relation columns: \`$rel_DataClass_attr_relation\`. \`CategoryOption.csv\` → **OptionCategory**; \`Colors.csv\` → **Color**.

### Graph
Purge (parallel, one out per dataclass) → CSV catalog → \`forkJoin\` all CSV ports → generate people (parallel) → \`forkJoin\` car deps → build/create cars → \`forkJoin\` booking deps → bookings → \`withLatestFrom\` link options/inventories/defects.

Sized by **\`datasetSize\`** (\`Tiny\`…\`VeryBig\`). Desktop/mobile (trusted folders).`

const peopleBaseFields = {
  firstname: '{{$faker.person.firstName}}',
  lastname: '{{$faker.person.lastName}}',
  phone:
    '0{{$faker.number.int | between:1000,9999}}{{$faker.number.int | between:1000,9999}}{{$faker.number.int | between:1,9}}',
  mail: '{{$this.firstname|lower}}.{{$this.lastname|lower}}@acme.qodlyrent.com',
  birthdate: '{{$faker.date.between | after:1940-01-01 | before:2004-12-31}}',
}

const customerFields = {
  ...peopleBaseFields,
  address: '{{$faker.location.streetAddress}}',
}

const employeeFields = {
  ...peopleBaseFields,
  ID_agency: '{{$pick|from:ds.Agency.ID}}',
}

function main(body: string): string {
  const indented = body
    .trim()
    .split('\n')
    .map((line) => (line.length > 0 ? `  ${line}` : line))
    .join('\n')
  return `async function main() {\n${indented}\n}`
}

/** Shared: pages from forkJoin / withLatestFrom are arrays of query results. */
const ENT = `const ent = (p) => p?.entities ?? []
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const keyOf = (row) => String(row?.__KEY ?? row?.id ?? '')
const asPages = (v) => (Array.isArray(v) ? v : [v])
const fromWire = () => inputs?.in ?? item`

const RESOLVE_SIZE = main(`const raw = env.datasetSize ?? env.size ?? vars.datasetSize ?? 'Tiny'
const size = String(raw).trim() || 'Tiny'
const presets = {
  VeryBig: { customers: 1000, employees: 200, cars: 200, pastDays: 90, futureDays: 60, bookingCars: 80 },
  Big: { customers: 500, employees: 100, cars: 100, pastDays: 60, futureDays: 45, bookingCars: 40 },
  Medium: { customers: 250, employees: 50, cars: 50, pastDays: 45, futureDays: 30, bookingCars: 25 },
  Small: { customers: 100, employees: 20, cars: 30, pastDays: 30, futureDays: 21, bookingCars: 15 },
  Tiny: { customers: 50, employees: 10, cars: 20, pastDays: 30, futureDays: 14, bookingCars: 10 },
}
const picked = presets[size] ?? presets.Tiny
return { datasetSize: presets[size] ? size : 'Tiny', ...picked }`)

const BUILD_CARS = main(`${ENT}
const [modelsPage, colorsPage, agenciesPage] = asPages(fromWire())
const models = ent(modelsPage)
const colors = ent(colorsPage)
const agencies = ent(agenciesPage)
if (!models.length || !colors.length || !agencies.length) {
  throw new Error('Need CarModel, Color, and Agency before generating cars')
}
const nbCars = Math.max(0, Number(vars.cars) || 0)
const pastDays = Math.max(1, Number(vars.pastDays) || 30)
const today = new Date()
const rows = []
for (let i = 0; i < nbCars; i++) {
  const age = 1 + Math.floor(Math.random() * pastDays)
  const buying = new Date(today)
  buying.setUTCDate(buying.getUTCDate() - age)
  const buyingDate = buying.toISOString().slice(0, 10)
  const tech = new Date(buying)
  tech.setUTCDate(tech.getUTCDate() + 1277)
  const insurance = new Date(buying)
  insurance.setUTCFullYear(insurance.getUTCFullYear() + 1)
  const oil = new Date(buying)
  if (age > 322) oil.setUTCDate(oil.getUTCDate() + 322)
  const tireRoll = Math.floor(Math.random() * 100)
  const tires = tireRoll < 97 ? 'Summer' : tireRoll === 99 ? 'Winter' : 'All-season'
  const plate = () => String.fromCharCode(65 + Math.floor(Math.random() * 26))
  const mid = String(1 + Math.floor(Math.random() * 999)).padStart(3, '0')
  const model = pick(models)
  const color = pick(colors)
  const agency = pick(agencies)
  rows.push({
    model: { __KEY: keyOf(model) },
    color: { __KEY: keyOf(color) },
    agency: { __KEY: keyOf(agency) },
    buyingDate,
    mileage: 31 * age,
    inMaintenance: false,
    tires,
    nextTechnicalVisit: tech.toISOString().slice(0, 10),
    endOfInsuranceValidity: insurance.toISOString().slice(0, 10),
    lastOilChange: oil.toISOString().slice(0, 10),
    registration: plate() + plate() + '-' + mid + '-' + plate() + plate(),
  })
}
return rows`)

const BUILD_BOOKINGS = main(`${ENT}
const [carsPage, customersPage, agenciesPage, statusesPage, optionsPage, elementsPage] = asPages(fromWire())
const cars = ent(carsPage)
const customers = ent(customersPage)
const agencies = ent(agenciesPage)
const statuses = ent(statusesPage)
const options = ent(optionsPage)
const elements = ent(elementsPage)
const validated = statuses.find((s) => s.label === 'Validated') ?? statuses[0]
if (!cars.length || !customers.length || !validated) {
  throw new Error('Need cars, customers, and Status before bookings')
}
const futureDays = Math.max(1, Number(vars.futureDays) || 14)
const maxCars = Math.min(cars.length, Math.max(1, Number(vars.bookingCars) || cars.length))
const hours = ['10:00:00','10:30:00','11:00:00','14:00:00','15:00:00','16:00:00','17:00:00','18:00:00']
const remarks = [
  'The defect is very slight.',
  'The defect is light.',
  'The defect is fairly visible.',
  'The defect is rather annoying.',
  'An average defect.',
]
const today = new Date()
const reservations = []
const chosenOptions = []
const pendingInventories = []

for (let ci = 0; ci < maxCars; ci++) {
  const car = cars[ci]
  const agencyKey = car.ID_agency ?? car.agency?.__KEY
  const categoryKey = car.model?.ID_category_car ?? car.model?.category?.__KEY
  let bookingDate = new Date(String(car.buyingDate ?? today.toISOString().slice(0, 10)))
  bookingDate.setUTCDate(bookingDate.getUTCDate() + 1)
  const end = new Date(today)
  end.setUTCDate(end.getUTCDate() + futureDays)
  let guard = 0
  while (bookingDate < end && guard < 8) {
    guard++
    const days = 2 + Math.floor(Math.random() * 9)
    const departure = new Date(bookingDate)
    const arrival = new Date(bookingDate)
    arrival.setUTCDate(arrival.getUTCDate() + days)
    const customer = pick(customers)
    const depAgency = agencyKey
      ? { __KEY: String(agencyKey) }
      : { __KEY: keyOf(pick(agencies)) }
    let arrAgency = depAgency
    if (Math.random() * 100 > 98 && agencies.length) arrAgency = { __KEY: keyOf(pick(agencies)) }
    const isPast = arrival < today
    const isOngoing = departure <= today && arrival >= today
    const reservationIndex = reservations.length
    const row = {
      car: { __KEY: keyOf(car) },
      customer: { __KEY: keyOf(customer) },
      departureAgency: depAgency,
      arrivalAgency: arrAgency,
      status: { __KEY: keyOf(validated) },
      departureDate: departure.toISOString().slice(0, 10),
      arrivalDate: arrival.toISOString().slice(0, 10),
      departureTime: pick(hours),
      arrivalTime: pick(hours),
      price: Number(car.model?.dailyRentalPrice ?? 50) * days,
      kilometersConsumed: isPast ? days * 31 : 0,
    }
    if (categoryKey) row.categoryCar = { __KEY: String(categoryKey) }
    reservations.push(row)
    if (options.length && Math.random() < 0.7) {
      const nOpt = 1 + Math.floor(Math.random() * 3)
      for (let o = 0; o < nOpt; o++) {
        chosenOptions.push({
          reservationIndex,
          optionChosen: { __KEY: keyOf(pick(options)) },
        })
      }
    }
    if (isPast || isOngoing) {
      pendingInventories.push({
        reservationIndex,
        date: departure.toISOString().slice(0, 10),
        time: pick(hours),
        carKey: keyOf(car),
      })
    }
    if (isPast) {
      pendingInventories.push({
        reservationIndex,
        date: arrival.toISOString().slice(0, 10),
        time: pick(hours),
        carKey: keyOf(car),
      })
    }
    const gap =
      departure >= new Date(today.getTime() + 15 * 86400000)
        ? 5 + Math.floor(Math.random() * 11)
        : 1 + Math.floor(Math.random() * 7)
    bookingDate = new Date(arrival)
    bookingDate.setUTCDate(bookingDate.getUTCDate() + gap)
  }
}

return { reservations, chosenOptions, pendingInventories, defectsMeta: { elements, remarks } }`)

const LINK_OPTIONS = main(`${ENT}
// withLatestFrom: [createdReservationsPage, bookingPlan]
const [createdPage, plan] = asPages(fromWire())
const created = ent(createdPage)
const chosen = plan?.chosenOptions ?? []
const pending = plan?.pendingInventories ?? []
const elements = plan?.defectsMeta?.elements ?? []
const remarks = plan?.defectsMeta?.remarks ?? ['Reported defect']
const chosenRows = []
for (const row of chosen) {
  const entRow = created[row.reservationIndex]
  if (!entRow || !row.optionChosen) continue
  chosenRows.push({
    reservation: { __KEY: keyOf(entRow) },
    optionChosen: row.optionChosen,
  })
}
const inventoryRows = []
const defectPlan = []
for (const inv of pending) {
  inventoryRows.push({ date: inv.date, time: inv.time })
  defectPlan.push({ carKey: inv.carKey, index: inventoryRows.length - 1 })
}
return { chosenRows, inventoryRows, defectPlan, defectSeed: { elements, remarks } }`)

const BUILD_DEFECTS = main(`${ENT}
// withLatestFrom: [forkJoin(chosen, inventories), linkPlan]
const [creates, link] = asPages(fromWire())
const createdInv = ent(creates?.[1] ?? creates)
const defectPlan = link?.defectPlan ?? []
const elements = link?.defectSeed?.elements ?? []
const remarks = link?.defectSeed?.remarks ?? ['Reported defect']
const defects = []
for (const row of defectPlan) {
  if (Math.random() * 10 <= 8) continue
  const inv = createdInv[row.index]
  if (!inv || !elements.length) continue
  const severity = 1 + Math.floor(Math.random() * Math.min(10, remarks.length))
  defects.push({
    inventory: { __KEY: keyOf(inv) },
    element: { __KEY: keyOf(pick(elements)) },
    severity,
    remark: remarks[severity - 1] ?? remarks[0],
    car: { __KEY: String(row.carKey) },
  })
}
return defects`)

const SUMMARY = main(`const countOf = (id) => {
  const r = nodes[id]?.stdout ?? nodes[id]?.output?.[0]
  return r?.count ?? r?.entities?.length ?? 0
}
const purgeNode = nodes.purgeAll
const purgedCount = (() => {
  if (!purgeNode) return 0
  if (typeof purgeNode.stdout?.count === 'number') return purgeNode.stdout.count
  const outs = Array.isArray(purgeNode.output) ? purgeNode.output : []
  return outs.reduce((sum, row) => sum + (Number(row?.count) || 0), 0)
})()
return {
  datasetSize: vars.datasetSize,
  purgedCount,
  customers: countOf('genCustomers'),
  employees: countOf('genEmployees'),
  cars: countOf('createCars'),
  reservations: countOf('createReservations'),
  chosenOptions: countOf('createChosenOptions'),
  inventories: countOf('createInventories'),
  defects: countOf('createDefects'),
}`)

/**
 * Demo seed via REST + trusted-folder CSVs (no dataInitSingleton).
 * Uses forkJoin / withLatestFrom to gather multi-port query results instead of
 * digging through `nodes.*` inside evaluate.
 */
export function createDemoDataFlow(): FlowDocument {
  const id = 'template-demo-data'
  const col = (i: number) => i * 260
  const row = (i: number) => i * 130

  const csvConfig: CsvImportConfig = {
    imports: CATALOG_IMPORTS.map((item) => ({
      port: item.dataClass,
      dataClass: item.dataClass,
      template: `{{$files.dataInit/${item.file}}}`,
      skipIfNotEmpty: false,
    })),
  }

  const catalogJoinPorts = forkJoinPorts(CATALOG_IMPORTS.length)
  const carJoinPorts = forkJoinPorts(3)
  const bookingJoinPorts = forkJoinPorts(6)
  const linkJoinPorts = {
    inputs: [{ name: 'in' }, { name: 'in2' }],
    outputs: [{ name: 'stdout' }],
  }

  const nodes: FlowNode[] = [
    node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start', config: {} }),
    node(
      'hint',
      'note',
      { x: col(0), y: row(1.5) },
      { name: 'Setup', notes: SETUP_NOTE, config: { text: SETUP_NOTE } }
    ),
    node(
      'resolveSize',
      'evaluate',
      { x: col(1), y: 0 },
      {
        name: 'Resolve size',
        notes: 'REST-safe presets from env/vars.datasetSize.',
        config: { code: RESOLVE_SIZE },
      }
    ),
    node(
      'params',
      'set',
      { x: col(2), y: 0 },
      {
        name: 'Counts',
        config: {
          assignments: [
            { key: 'datasetSize', value: '{{inputs.in.datasetSize}}' },
            { key: 'customers', value: '{{inputs.in.customers}}' },
            { key: 'employees', value: '{{inputs.in.employees}}' },
            { key: 'cars', value: '{{inputs.in.cars}}' },
            { key: 'pastDays', value: '{{inputs.in.pastDays}}' },
            { key: 'futureDays', value: '{{inputs.in.futureDays}}' },
            { key: 'bookingCars', value: '{{inputs.in.bookingCars}}' },
            { key: 'seedFolder', value: '{{vars.seedFolder}}' },
          ],
        },
      }
    ),
    node(
      'purgeAll',
      'purge',
      { x: col(3), y: 0 },
      {
        name: 'Purge all',
        notes: 'One out port per dataclass; deletes run in parallel.',
        config: {
          mode: 'all',
          dataClasses: [...TABLES_TO_DROP],
          dataClass: TABLES_TO_DROP[0],
          filter: '',
          entitySetId: '',
        },
      }
    ),
    node(
      'csvCatalog',
      'csv',
      { x: col(4), y: 0 },
      {
        name: 'Import catalog CSVs',
        notes: 'One port per dataclass (import order preserved).',
        config: csvConfig,
      }
    ),
    node(
      'joinCatalog',
      'opForkJoin',
      { x: col(5), y: 0 },
      {
        name: 'Join catalog imports',
        notes: 'forkJoin every CSV port before generating people.',
        inputs: catalogJoinPorts.inputs,
        outputs: catalogJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'genCustomers',
      'generate',
      { x: col(6), y: row(-0.5) },
      {
        name: 'Generate customers',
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
      { x: col(6), y: row(0.5) },
      {
        name: 'Generate employees',
        notes: 'Parallel with customers after all CSVs; $pick Agency IDs.',
        config: {
          dataClass: 'Employee',
          count: '{{vars.employees}}',
          fields: employeeFields,
        },
      }
    ),
    node(
      'joinPeople',
      'opForkJoin',
      { x: col(7), y: 0 },
      {
        name: 'Join people',
        notes: 'Wait for customer + employee generates.',
        inputs: forkJoinPorts(2).inputs,
        outputs: forkJoinPorts(2).outputs,
        config: {},
      }
    ),
    node(
      'listCarDeps',
      'query',
      { x: col(8), y: 0 },
      {
        name: 'List car deps',
        config: {
          queries: [
            { port: 'CarModel', dataClass: 'CarModel', filter: '', top: 500 },
            { port: 'Color', dataClass: 'Color', filter: '', top: 100 },
            { port: 'Agency', dataClass: 'Agency', filter: '', top: 500 },
          ],
        },
      }
    ),
    node(
      'joinCarDeps',
      'opForkJoin',
      { x: col(9), y: 0 },
      {
        name: 'Join car deps',
        notes: 'forkJoin CarModel + Color + Agency pages.',
        inputs: carJoinPorts.inputs,
        outputs: carJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'buildCars',
      'evaluate',
      { x: col(10), y: 0 },
      {
        name: 'Build cars',
        notes: 'Reads forkJoin pages from item (inbound / inputs.in).',
        config: { code: BUILD_CARS },
      }
    ),
    node(
      'createCars',
      'create',
      { x: col(11), y: 0 },
      {
        name: 'Create cars',
        config: {
          dataClass: 'Car',
          entities: '{{inputs.in}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'listBookingDeps',
      'query',
      { x: col(12), y: 0 },
      {
        name: 'List booking deps',
        config: {
          queries: [
            { port: 'Car', dataClass: 'Car', filter: '', top: 500 },
            { port: 'Customer', dataClass: 'Customer', filter: '', top: 500 },
            { port: 'Agency', dataClass: 'Agency', filter: '', top: 500 },
            { port: 'Status', dataClass: 'Status', filter: '', top: 20 },
            { port: 'OptionAvailable', dataClass: 'OptionAvailable', filter: '', top: 100 },
            { port: 'DefectiveElement', dataClass: 'DefectiveElement', filter: '', top: 100 },
          ],
        },
      }
    ),
    node(
      'joinBookingDeps',
      'opForkJoin',
      { x: col(13), y: 0 },
      {
        name: 'Join booking deps',
        notes: 'forkJoin all booking query ports.',
        inputs: bookingJoinPorts.inputs,
        outputs: bookingJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'buildBookings',
      'evaluate',
      { x: col(14), y: 0 },
      {
        name: 'Build bookings',
        notes: 'item = [cars, customers, agencies, statuses, options, elements].',
        config: { code: BUILD_BOOKINGS },
      }
    ),
    node(
      'createReservations',
      'create',
      { x: col(15), y: 0 },
      {
        name: 'Create reservations',
        config: {
          dataClass: 'Reservation',
          entities: '{{inputs.in.reservations}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'linkCreated',
      'opWithLatestFrom',
      { x: col(16), y: 0 },
      {
        name: 'Pair plan + created',
        notes: 'withLatestFrom: created reservations + booking plan.',
        inputs: linkJoinPorts.inputs,
        outputs: linkJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'linkOptions',
      'evaluate',
      { x: col(17), y: 0 },
      {
        name: 'Link options + inventories',
        config: { code: LINK_OPTIONS },
      }
    ),
    node(
      'createChosenOptions',
      'create',
      { x: col(18), y: row(-0.5) },
      {
        name: 'Create chosen options',
        config: {
          dataClass: 'ChosenOptions',
          entities: '{{inputs.in.chosenRows}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'createInventories',
      'create',
      { x: col(18), y: row(0.5) },
      {
        name: 'Create inventories',
        config: {
          dataClass: 'Inventory',
          entities: '{{inputs.in.inventoryRows}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'joinCreates',
      'opForkJoin',
      { x: col(19), y: 0 },
      {
        name: 'Join option/inventory creates',
        inputs: forkJoinPorts(2).inputs,
        outputs: forkJoinPorts(2).outputs,
        config: {},
      }
    ),
    node(
      'pairDefects',
      'opWithLatestFrom',
      { x: col(20), y: 0 },
      {
        name: 'Pair creates + plan',
        notes: 'withLatestFrom: create results + linkOptions plan.',
        inputs: linkJoinPorts.inputs,
        outputs: linkJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'buildDefects',
      'evaluate',
      { x: col(21), y: 0 },
      {
        name: 'Build defects',
        notes: 'item = [createForkJoin, linkPlan].',
        config: { code: BUILD_DEFECTS },
      }
    ),
    node(
      'createDefects',
      'create',
      { x: col(22), y: 0 },
      {
        name: 'Create defects',
        config: {
          dataClass: 'Defect',
          entities: '{{inputs.in}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'summary',
      'evaluate',
      { x: col(23), y: 0 },
      { name: 'Summary', config: { code: SUMMARY } }
    ),
    node(
      'done',
      'log',
      { x: col(24), y: 0 },
      {
        name: 'Done',
        config: {
          message: 'REST demo seed finished ({{vars.datasetSize}}): {{inputs.in}}',
          level: 'info',
        },
      }
    ),
  ]

  const catalogEdges = CATALOG_IMPORTS.map((item, i) =>
    edge(`e4c${i}`, 'csvCatalog', 'joinCatalog', item.dataClass, i === 0 ? 'in' : `in${i + 1}`)
  )

  const edges = [
    edge('e0', 'start', 'resolveSize'),
    edge('e1', 'resolveSize', 'params'),
    edge('e2', 'params', 'purgeAll'),
    // All purge ports emit together after Promise.all; any class gates CSV.
    edge('e3', 'purgeAll', 'csvCatalog', TABLES_TO_DROP[0]),
    ...catalogEdges,
    edge('e4j', 'joinCatalog', 'genCustomers'),
    edge('e4k', 'joinCatalog', 'genEmployees'),
    edge('e5a', 'genCustomers', 'joinPeople', 'stdout', 'in'),
    edge('e5b', 'genEmployees', 'joinPeople', 'stdout', 'in2'),
    edge('e6', 'joinPeople', 'listCarDeps'),
    edge('e7a', 'listCarDeps', 'joinCarDeps', 'CarModel', 'in'),
    edge('e7b', 'listCarDeps', 'joinCarDeps', 'Color', 'in2'),
    edge('e7c', 'listCarDeps', 'joinCarDeps', 'Agency', 'in3'),
    edge('e8', 'joinCarDeps', 'buildCars'),
    edge('e9', 'buildCars', 'createCars'),
    edge('e10', 'createCars', 'listBookingDeps'),
    edge('e11a', 'listBookingDeps', 'joinBookingDeps', 'Car', 'in'),
    edge('e11b', 'listBookingDeps', 'joinBookingDeps', 'Customer', 'in2'),
    edge('e11c', 'listBookingDeps', 'joinBookingDeps', 'Agency', 'in3'),
    edge('e11d', 'listBookingDeps', 'joinBookingDeps', 'Status', 'in4'),
    edge('e11e', 'listBookingDeps', 'joinBookingDeps', 'OptionAvailable', 'in5'),
    edge('e11f', 'listBookingDeps', 'joinBookingDeps', 'DefectiveElement', 'in6'),
    edge('e12', 'joinBookingDeps', 'buildBookings'),
    edge('e13', 'buildBookings', 'createReservations'),
    edge('e14a', 'createReservations', 'linkCreated', 'stdout', 'in'),
    edge('e14b', 'buildBookings', 'linkCreated', 'stdout', 'in2'),
    edge('e15', 'linkCreated', 'linkOptions'),
    edge('e16a', 'linkOptions', 'createChosenOptions'),
    edge('e16b', 'linkOptions', 'createInventories'),
    edge('e17a', 'createChosenOptions', 'joinCreates', 'stdout', 'in'),
    edge('e17b', 'createInventories', 'joinCreates', 'stdout', 'in2'),
    edge('e18a', 'joinCreates', 'pairDefects', 'stdout', 'in'),
    edge('e18b', 'linkOptions', 'pairDefects', 'stdout', 'in2'),
    edge('e19', 'pairDefects', 'buildDefects'),
    edge('e20', 'buildDefects', 'createDefects'),
    edge('e21', 'createDefects', 'summary'),
    edge('e22', 'summary', 'done'),
  ]

  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id,
    name: 'Demo data',
    description:
      'Purge, import catalog CSVs from trusted folder dataInit, then generate people/cars/bookings via REST ($faker). Uses forkJoin / withLatestFrom. No singleton.',
    tags: ['template', 'seed', 'demo', 'rest', 'csv', 'trusted-folders', 'operators'],
    updatedAt: new Date().toISOString(),
    variables: [
      { key: 'datasetSize', value: 'Tiny' },
      { key: 'seedFolder', value: 'dataInit' },
    ],
    nodes,
    edges,
  }
}
