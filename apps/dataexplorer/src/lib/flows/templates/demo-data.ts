import { csvOutputPorts } from '../csv-config'
import { defaultPortsForType } from '../ports'
import { queryOutputPorts } from '../query-config'
import {
  type CsvImportConfig,
  FLOW_SCHEMA_VERSION,
  type FlowDocument,
  type FlowNode,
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

const SETUP_NOTE = `REST seed mirroring \`dataInitSingleton.generateData\` **without** calling the singleton.

### Trusted folder
1. Add a trusted folder with alias **\`dataInit\`** (flow var \`seedFolder\`).
2. Place the catalog CSVs from \`apps/base/Resources/dataInit\` (same filenames).
3. Relation columns use \`$rel_DataClass_attr_relation\` (e.g. \`$rel_Region_code_region\`).
4. \`CategoryOption.csv\` → dataclass **OptionCategory**; \`Colors.csv\` → **Color**.

### Generated (faker / evaluate)
Customer, Employee, Car, Reservation, ChosenOptions, Inventory, Defect — sized by **\`datasetSize\`** (\`Tiny\`…\`VeryBig\`, REST-safe counts).

Requires **desktop/mobile** (trusted folders). Photos under \`Colors/\` and \`OptionImage/\` are optional.`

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

const entitiesOf = (expr: string) => `${expr}?.entities ?? ${expr}?.output?.[0]?.entities ?? []`

function wrapEvaluateMain(body: string): string {
  const indented = body
    .trim()
    .split('\n')
    .map((line) => (line.length > 0 ? `  ${line}` : line))
    .join('\n')
  return `async function main() {\n${indented}\n}`
}

const BUILD_CARS_CODE =
  wrapEvaluateMain(`const models = ${entitiesOf('nodes.listCarDeps?.CarModel')}
const colors = ${entitiesOf('nodes.listCarDeps?.Color')}
const agencies = ${entitiesOf('nodes.listCarDeps?.Agency')}
if (!models.length || !colors.length || !agencies.length) {
  throw new Error('Need CarModel, Color, and Agency rows before generating cars')
}
const nbCars = Math.max(0, Number(vars.cars) || 0)
const pastDays = Math.max(1, Number(vars.pastDays) || 30)
const today = new Date()
const rows = []
for (let i = 0; i < nbCars; i++) {
  const age = 1 + Math.floor(Math.random() * pastDays)
  const buying = new Date(today.getTime())
  buying.setUTCDate(buying.getUTCDate() - age)
  const buyingDate = buying.toISOString().slice(0, 10)
  const tech = new Date(buying.getTime())
  tech.setUTCDate(tech.getUTCDate() + 1277)
  const insurance = new Date(buying.getTime())
  insurance.setUTCFullYear(insurance.getUTCFullYear() + 1)
  const oil = new Date(buying.getTime())
  if (age > 322) oil.setUTCDate(oil.getUTCDate() + 322)
  const tireRoll = Math.floor(Math.random() * 100)
  const tires = tireRoll < 97 ? 'Summer' : tireRoll === 99 ? 'Winter' : 'All-season'
  const a = String.fromCharCode(65 + Math.floor(Math.random() * 26))
  const b = String.fromCharCode(65 + Math.floor(Math.random() * 26))
  const c = String.fromCharCode(65 + Math.floor(Math.random() * 26))
  const d = String.fromCharCode(65 + Math.floor(Math.random() * 26))
  const mid = String(1 + Math.floor(Math.random() * 999)).padStart(3, '0')
  const model = models[Math.floor(Math.random() * models.length)]
  const color = colors[Math.floor(Math.random() * colors.length)]
  const agency = agencies[Math.floor(Math.random() * agencies.length)]
  rows.push({
    model: { __KEY: String(model.__KEY ?? model.id) },
    color: { __KEY: String(color.__KEY ?? color.id) },
    agency: { __KEY: String(agency.__KEY ?? agency.id) },
    buyingDate,
    mileage: 31 * age,
    inMaintenance: false,
    tires,
    nextTechnicalVisit: tech.toISOString().slice(0, 10),
    endOfInsuranceValidity: insurance.toISOString().slice(0, 10),
    lastOilChange: oil.toISOString().slice(0, 10),
    registration: a + b + '-' + mid + '-' + c + d,
  })
}
return rows`)

const BUILD_BOOKINGS_CODE =
  wrapEvaluateMain(`const cars = ${entitiesOf('nodes.listBookingDeps?.Car')}
const customers = ${entitiesOf('nodes.listBookingDeps?.Customer')}
const agencies = ${entitiesOf('nodes.listBookingDeps?.Agency')}
const statuses = ${entitiesOf('nodes.listBookingDeps?.Status')}
const options = ${entitiesOf('nodes.listBookingDeps?.OptionAvailable')}
const elements = ${entitiesOf('nodes.listBookingDeps?.DefectiveElement')}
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
  const end = new Date(today.getTime())
  end.setUTCDate(end.getUTCDate() + futureDays)
  let guard = 0
  while (bookingDate < end && guard < 8) {
    guard++
    const days = 2 + Math.floor(Math.random() * 9)
    const departure = new Date(bookingDate.getTime())
    const arrival = new Date(bookingDate.getTime())
    arrival.setUTCDate(arrival.getUTCDate() + days)
    const customer = customers[Math.floor(Math.random() * customers.length)]
    const depAgency = agencyKey
      ? { __KEY: String(agencyKey) }
      : { __KEY: String(agencies[Math.floor(Math.random() * Math.max(1, agencies.length))]?.__KEY ?? '') }
    let arrAgency = depAgency
    if (Math.random() * 100 > 98 && agencies.length) {
      arrAgency = { __KEY: String(agencies[Math.floor(Math.random() * agencies.length)].__KEY) }
    }
    const priceBase = Number(car.model?.dailyRentalPrice ?? 50) * days
    const isPast = arrival < today
    const isOngoing = departure <= today && arrival >= today
    const reservationIndex = reservations.length
    const row = {
      car: { __KEY: String(car.__KEY ?? car.id) },
      customer: { __KEY: String(customer.__KEY ?? customer.id) },
      departureAgency: depAgency,
      arrivalAgency: arrAgency,
      status: { __KEY: String(validated.__KEY ?? validated.id) },
      departureDate: departure.toISOString().slice(0, 10),
      arrivalDate: arrival.toISOString().slice(0, 10),
      departureTime: hours[Math.floor(Math.random() * hours.length)],
      arrivalTime: hours[Math.floor(Math.random() * hours.length)],
      price: priceBase,
      kilometersConsumed: isPast ? days * 31 : 0,
    }
    if (categoryKey) row.categoryCar = { __KEY: String(categoryKey) }
    reservations.push(row)
    if (options.length && Math.random() < 0.7) {
      const nOpt = 1 + Math.floor(Math.random() * 3)
      for (let o = 0; o < nOpt; o++) {
        const opt = options[Math.floor(Math.random() * options.length)]
        chosenOptions.push({
          reservationIndex,
          optionChosen: { __KEY: String(opt.__KEY ?? opt.id) },
        })
      }
    }
    if (isPast || isOngoing) {
      pendingInventories.push({
        reservationIndex,
        date: departure.toISOString().slice(0, 10),
        time: hours[Math.floor(Math.random() * hours.length)],
        carKey: String(car.__KEY ?? car.id),
      })
    }
    if (isPast) {
      pendingInventories.push({
        reservationIndex,
        date: arrival.toISOString().slice(0, 10),
        time: hours[Math.floor(Math.random() * hours.length)],
        carKey: String(car.__KEY ?? car.id),
      })
    }
    const gap = departure >= new Date(today.getTime() + 15 * 86400000)
      ? 5 + Math.floor(Math.random() * 11)
      : 1 + Math.floor(Math.random() * 7)
    bookingDate = new Date(arrival.getTime())
    bookingDate.setUTCDate(bookingDate.getUTCDate() + gap)
  }
}

return {
  reservations,
  chosenOptions,
  pendingInventories,
  defectsMeta: { elements, remarks },
}`)

/**
 * Demo seed via REST + trusted-folder CSVs (no dataInitSingleton).
 * Catalog / list steps use multi-port csv + query blocks to keep the graph short.
 */
export function createDemoDataFlow(): FlowDocument {
  const id = 'template-demo-data'
  const col = (i: number) => i * 280
  const row = (i: number) => i * 140

  const csvConfig: CsvImportConfig = {
    imports: CATALOG_IMPORTS.map((item) => ({
      port: item.dataClass,
      dataClass: item.dataClass,
      template: `{{$files.dataInit/${item.file}}}`,
      skipIfNotEmpty: false,
    })),
  }

  const firstCsvPort = CATALOG_IMPORTS[0]?.dataClass ?? 'stdout'

  const nodes: FlowNode[] = [
    node('start', 'manual', { x: col(0), y: 0 }, { name: 'Start', config: {} }),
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
      'resolveSize',
      'evaluate',
      { x: col(1), y: 0 },
      {
        name: 'Resolve size',
        notes: 'REST-safe presets (smaller than 4D Tiny/Small/…).',
        config: {
          code: wrapEvaluateMain(`const raw = env.datasetSize ?? env.size ?? vars.datasetSize ?? 'Tiny'
const size = String(raw).trim() || 'Tiny'
const presets = {
  VeryBig: { customers: 1000, employees: 200, cars: 200, pastDays: 90, futureDays: 60, bookingCars: 80 },
  Big: { customers: 500, employees: 100, cars: 100, pastDays: 60, futureDays: 45, bookingCars: 40 },
  Medium: { customers: 250, employees: 50, cars: 50, pastDays: 45, futureDays: 30, bookingCars: 25 },
  Small: { customers: 100, employees: 20, cars: 30, pastDays: 30, futureDays: 21, bookingCars: 15 },
  Tiny: { customers: 50, employees: 10, cars: 20, pastDays: 30, futureDays: 14, bookingCars: 10 },
}
const picked = presets[size] ?? presets.Tiny
return { datasetSize: presets[size] ? size : 'Tiny', ...picked }`),
        },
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
        notes: 'Drop tables like dataInitSingleton.tablesToDrop.',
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
      'genCustomers',
      'generate',
      { x: col(5), y: 0 },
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
      { x: col(6), y: 0 },
      {
        name: 'Generate employees',
        notes: 'Links ID_agency via $pick from Agency IDs.',
        config: {
          dataClass: 'Employee',
          count: '{{vars.employees}}',
          fields: employeeFields,
        },
      }
    ),
    node(
      'listCarDeps',
      'query',
      { x: col(7), y: 0 },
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
      'buildCars',
      'evaluate',
      { x: col(8), y: 0 },
      {
        name: 'Build cars',
        notes: 'Mirrors createCars (mileage, tires, plates, dates).',
        config: { code: BUILD_CARS_CODE },
      }
    ),
    node(
      'createCars',
      'create',
      { x: col(9), y: 0 },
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
      { x: col(10), y: 0 },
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
      'buildBookings',
      'evaluate',
      { x: col(11), y: 0 },
      {
        name: 'Build bookings',
        notes: 'Builds reservation payloads (options / inventories applied next).',
        config: { code: BUILD_BOOKINGS_CODE },
      }
    ),
    node(
      'createReservations',
      'create',
      { x: col(12), y: 0 },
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
      'linkOptions',
      'evaluate',
      { x: col(13), y: 0 },
      {
        name: 'Link options + inventories',
        notes:
          'Maps reservation indices to created keys; builds ChosenOptions / Inventory / Defect.',
        config: {
          code: wrapEvaluateMain(`const plan = nodes.buildBookings?.stdout ?? nodes.buildBookings?.output?.[0] ?? {}
const created = nodes.createReservations?.stdout?.entities ?? nodes.createReservations?.output?.[0]?.entities ?? []
const chosen = plan.chosenOptions ?? []
const pending = plan.pendingInventories ?? []
const elements = plan.defectsMeta?.elements ?? []
const remarks = plan.defectsMeta?.remarks ?? ['Reported defect']
const chosenRows = []
for (const row of chosen) {
  const ent = created[row.reservationIndex]
  if (!ent || !row.optionChosen) continue
  chosenRows.push({
    reservation: { __KEY: String(ent.__KEY ?? ent.id) },
    optionChosen: row.optionChosen,
  })
}
const inventoryRows = []
const defectPlan = []
for (const inv of pending) {
  inventoryRows.push({ date: inv.date, time: inv.time })
  defectPlan.push({ carKey: inv.carKey, index: inventoryRows.length - 1 })
}
return { chosenRows, inventoryRows, defectPlan, defectSeed: { elements, remarks } }`),
        },
      }
    ),
    node(
      'createChosenOptions',
      'create',
      { x: col(14), y: 0 },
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
      { x: col(15), y: 0 },
      {
        name: 'Create inventories',
        notes: 'Reads inventory rows from linkOptions (not prior create output).',
        config: {
          dataClass: 'Inventory',
          entities: '{{nodes.linkOptions.stdout.inventoryRows}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'buildDefects',
      'evaluate',
      { x: col(16), y: 0 },
      {
        name: 'Build defects',
        config: {
          code: wrapEvaluateMain(`const link = nodes.linkOptions?.stdout ?? nodes.linkOptions?.output?.[0] ?? {}
const createdInv = nodes.createInventories?.stdout?.entities ?? nodes.createInventories?.output?.[0]?.entities ?? []
const defectPlan = link.defectPlan ?? []
const elements = link.defectSeed?.elements ?? []
const remarks = link.defectSeed?.remarks ?? ['Reported defect']
const defects = []
for (const item of defectPlan) {
  if (Math.random() * 10 <= 8) continue
  const inv = createdInv[item.index]
  if (!inv || !elements.length) continue
  const severity = 1 + Math.floor(Math.random() * Math.min(10, remarks.length))
  const el = elements[Math.floor(Math.random() * elements.length)]
  defects.push({
    inventory: { __KEY: String(inv.__KEY ?? inv.id) },
    element: { __KEY: String(el.__KEY ?? el.id) },
    severity,
    remark: remarks[severity - 1] ?? remarks[0],
    car: { __KEY: String(item.carKey) },
  })
}
return defects`),
        },
      }
    ),
    node(
      'createDefects',
      'create',
      { x: col(17), y: 0 },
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
      { x: col(18), y: 0 },
      {
        name: 'Summary',
        config: {
          code: wrapEvaluateMain(`const countOf = (id) => {
  const r = nodes[id]?.stdout ?? nodes[id]?.output?.[0]
  return r?.count ?? r?.entities?.length ?? 0
}
return {
  datasetSize: vars.datasetSize,
  purgedCount: nodes.purgeAll?.stdout?.count ?? nodes.purgeAll?.output?.[0]?.count ?? 0,
  customers: countOf('genCustomers'),
  employees: countOf('genEmployees'),
  cars: countOf('createCars'),
  reservations: countOf('createReservations'),
  chosenOptions: countOf('createChosenOptions'),
  inventories: countOf('createInventories'),
  defects: countOf('createDefects'),
}`),
        },
      }
    ),
    node(
      'done',
      'log',
      { x: col(19), y: 0 },
      {
        name: 'Done',
        config: {
          message: 'REST demo seed finished ({{vars.datasetSize}}): {{inputs.in}}',
          level: 'info',
        },
      }
    ),
  ]

  const chain: Array<{ source: string; target: string; handle?: string }> = [
    { source: 'start', target: 'resolveSize' },
    { source: 'resolveSize', target: 'params' },
    { source: 'params', target: 'purgeAll' },
    { source: 'purgeAll', target: 'csvCatalog' },
    { source: 'csvCatalog', target: 'genCustomers', handle: firstCsvPort },
    { source: 'genCustomers', target: 'genEmployees' },
    { source: 'genEmployees', target: 'listCarDeps' },
    { source: 'listCarDeps', target: 'buildCars', handle: 'CarModel' },
    { source: 'buildCars', target: 'createCars' },
    { source: 'createCars', target: 'listBookingDeps' },
    { source: 'listBookingDeps', target: 'buildBookings', handle: 'Car' },
    { source: 'buildBookings', target: 'createReservations' },
    { source: 'createReservations', target: 'linkOptions' },
    { source: 'linkOptions', target: 'createChosenOptions' },
    { source: 'createChosenOptions', target: 'createInventories' },
    { source: 'createInventories', target: 'buildDefects' },
    { source: 'buildDefects', target: 'createDefects' },
    { source: 'createDefects', target: 'summary' },
    { source: 'summary', target: 'done' },
  ]

  const edges = chain.map((c, i) => edge(`e${i}`, c.source, c.target, c.handle ?? 'stdout', 'in'))

  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id,
    name: 'Demo data',
    description:
      'Purge, import catalog CSVs from trusted folder dataInit, then generate people/cars/bookings via REST ($faker). No singleton.',
    tags: ['template', 'seed', 'demo', 'rest', 'csv', 'trusted-folders'],
    updatedAt: new Date().toISOString(),
    variables: [
      { key: 'datasetSize', value: 'Tiny' },
      { key: 'seedFolder', value: 'dataInit' },
    ],
    nodes,
    edges,
  }
}
