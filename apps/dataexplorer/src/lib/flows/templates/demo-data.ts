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

const SETUP_NOTE = `REST seed mirroring \`dataInitSingleton.generate\` / \`generateData\` **without** the singleton.

### Trusted folder
1. Alias **\`dataInit\`** (var \`seedFolder\`) → CSVs from \`apps/base/Resources/dataInit\`.
2. Relation columns: \`$rel_DataClass_attr_relation\`. \`CategoryOption.csv\` → **OptionCategory**; \`Colors.csv\` → **Color**.

### Graph (same steps as singleton)
Purge → CSV catalog → people → option/color photos → agency managers → employee photos/agencies → cars → bookings (all cars) → options / inventories / defects.

Sized by **\`datasetSize\`** with the **exact** \`generate\` presets (\`Tiny\`…\`VeryBig\`). Desktop/mobile (trusted folders).`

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
// Same presets as dataInitSingleton.generate (nbCars / nbPastDays / nbDaysFuture / customers / employees).
const presets = {
  VeryBig: { customers: 100000, employees: 10000, cars: 30000, pastDays: 365, futureDays: 365 },
  Big: { customers: 50000, employees: 5000, cars: 25000, pastDays: 180, futureDays: 180 },
  Medium: { customers: 20000, employees: 2000, cars: 10000, pastDays: 90, futureDays: 90 },
  Small: { customers: 20000, employees: 2000, cars: 1000, pastDays: 45, futureDays: 45 },
  Tiny: { customers: 10000, employees: 1000, cars: 200, pastDays: 30, futureDays: 30 },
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
const [carsPage, customersPage, agenciesPage, statusesPage, optionsPage, elementsPage, employeesPage] = asPages(fromWire())
// Prefer create/generate outputs so we book every car (query $top may truncate Large+).
const fromCreateCars = ent(nodes.createCars?.stdout ?? nodes.createCars?.output?.[0])
const fromGenCustomers = ent(nodes.genCustomers?.stdout ?? nodes.genCustomers?.output?.[0])
const fromGenEmployees = ent(nodes.genEmployees?.stdout ?? nodes.genEmployees?.output?.[0])
const cars = fromCreateCars.length ? fromCreateCars : ent(carsPage)
const customers = fromGenCustomers.length ? fromGenCustomers : ent(customersPage)
const employees = fromGenEmployees.length ? fromGenEmployees : ent(employeesPage)
const agencies = ent(agenciesPage)
const statuses = ent(statusesPage)
const options = ent(optionsPage)
const elements = ent(elementsPage)
const validated = statuses.find((s) => s.label === 'Validated') ?? statuses[0]
const abandon = options.find((o) => o.label === 'Car abandonment') ?? null
if (!cars.length || !customers.length || !validated) {
  throw new Error('Need cars, customers, and Status before bookings')
}
if (!employees.length) throw new Error('Need employees before bookings (reservation.employee)')
const futureDays = Math.max(1, Number(vars.futureDays) || 30)
const hours = [
  '10:00:00','10:30:00','11:00:00','11:30:00','12:00:00',
  '14:00:00','14:30:00','15:00:00','15:30:00','16:00:00','16:30:00',
  '17:00:00','17:30:00','18:00:00','18:30:00','19:00:00',
]
const remarks = [
  'The defect is very slight. There’s not a lot of damage to the part, but it has to be reported.',
  'The defect is light, but there is a small difference compared to the original condition of the part.',
  'The defect is fairly visible in relation to the normal condition of the vehicle. It should be notified and repaired.',
  'The defect is rather annoying, one notices it visually and can cause discomfort.',
  'An average defect. It is not essential to have it repaired, but it is starting to be desirable.',
  'This is a defect that is quite visible, we can call it slightly above average, but it is quite repairable.',
  'A defect that begins to be disabling, the defective element should be repaired or replaced as soon as possible.',
  'The defect is of an advanced gravity level. The part must be repaired or replaced as soon as possible.',
  'The defect is at the level of almost maximum severity, the repairers must act on the vehicle as soon as possible before its next booking.',
  'The defect is at the maximum severity level, you must make an appointment with a mechanic to repair it as soon as possible.',
]
const today = new Date()
today.setUTCHours(0, 0, 0, 0)
const end = new Date(today)
end.setUTCDate(end.getUTCDate() + futureDays)
const reservations = []
const chosenOptions = []
const pendingInventories = []

for (const car of cars) {
  const agencyKey = String(car.ID_agency ?? car.agency?.__KEY ?? keyOf(pick(agencies)))
  const categoryKey = car.model?.ID_category_car ?? car.model?.category?.__KEY ?? null
  let bookingDate = new Date(String(car.buyingDate ?? today.toISOString().slice(0, 10)))
  bookingDate.setUTCDate(bookingDate.getUTCDate() + 1)
  while (bookingDate < end) {
    const days = 2 + Math.floor(Math.random() * 9)
    const departure = new Date(bookingDate)
    const arrival = new Date(bookingDate)
    arrival.setUTCDate(arrival.getUTCDate() + days)
    const customer = pick(customers)
    const employee = pick(employees)
    const depAgency = { __KEY: agencyKey }
    let arrAgency = depAgency
    let forceAbandon = false
    if (Math.random() * 100 > 98 && agencies.length) {
      arrAgency = { __KEY: keyOf(pick(agencies)) }
      forceAbandon = Boolean(abandon)
    }
    const isPast = arrival < today
    const isOngoing = departure <= today && arrival >= today
    const reservationIndex = reservations.length
    const row = {
      car: { __KEY: keyOf(car) },
      customer: { __KEY: keyOf(customer) },
      employee: { __KEY: keyOf(employee) },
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
    if (forceAbandon && abandon) {
      chosenOptions.push({
        reservationIndex,
        optionChosen: { __KEY: keyOf(abandon) },
      })
    } else if (options.length && Math.random() * 10 < 8) {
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
        employeeKey: keyOf(employee),
        kind: 'departure',
      })
    }
    if (isPast) {
      pendingInventories.push({
        reservationIndex,
        date: arrival.toISOString().slice(0, 10),
        time: pick(hours),
        carKey: keyOf(car),
        employeeKey: keyOf(employee),
        kind: 'arrival',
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

const BUILD_CATALOG_PHOTOS = main(`${ENT}
const [colorsPage, optionsPage] = asPages(fromWire())
const colors = ent(colorsPage)
const options = ent(optionsPage)
const colorRows = colors.map((c, i) => ({
  __KEY: keyOf(c),
  photo: '/RESOURCES/dataInit/Colors/' + (i + 1) + '.jpg',
}))
const optionRows = options
  .filter((o) => o.label)
  .map((o) => ({
    __KEY: keyOf(o),
    photo: '/RESOURCES/dataInit/OptionImage/' + String(o.label) + '.jpg',
  }))
return { colorRows, optionRows }`)

const BUILD_AGENCY_MANAGERS = main(`${ENT}
const [agenciesPage, employeesPage] = asPages(fromWire())
const agencies = ent(agenciesPage)
const employees = ent(employeesPage)
if (!employees.length) return []
let pool = [...employees]
const rows = []
for (const agency of agencies) {
  if (agency.ID_manager || agency.manager?.__KEY) continue
  if (!pool.length) pool = [...employees]
  const idx = Math.floor(Math.random() * pool.length)
  const manager = pool.splice(idx, 1)[0]
  rows.push({ __KEY: keyOf(agency), manager: { __KEY: keyOf(manager) } })
}
return rows`)

const BUILD_EMPLOYEE_INFOS = main(`${ENT}
const [employeesPage, agenciesPage] = asPages(fromWire())
const employees = ent(employeesPage)
const agencies = ent(agenciesPage)
if (!employees.length || !agencies.length) return []
const [femaleEntries, maleEntries] = await Promise.all([
  files.list('{{$files.dataInit/femalefaces}}'),
  files.list('{{$files.dataInit/malefaces}}'),
])
const femaleFiles = femaleEntries.filter((f) => f.kind === 'file')
const maleFiles = maleEntries.filter((f) => f.kind === 'file')
const rows = []
for (const emp of employees) {
  const patch = { __KEY: keyOf(emp) }
  let dirty = false
  if (!emp.photo && (femaleFiles.length || maleFiles.length)) {
    const useFemale = Math.random() < 0.5 && femaleFiles.length
    const file = useFemale
      ? femaleFiles[Math.floor(Math.random() * femaleFiles.length)]
      : maleFiles[Math.floor(Math.random() * maleFiles.length)]
    if (file?.name) {
      patch.photo = '/RESOURCES/dataInit/' + (useFemale ? 'femalefaces/' : 'malefaces/') + file.name
      dirty = true
    }
  }
  if (!(emp.ID_agency || emp.employeeAgency?.__KEY)) {
    patch.employeeAgency = { __KEY: keyOf(pick(agencies)) }
    dirty = true
  }
  if (dirty) rows.push(patch)
}
return rows`)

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
  const res = created[inv.reservationIndex]
  if (!res) continue
  const base = {
    date: inv.date,
    time: inv.time,
    employee: { __KEY: String(inv.employeeKey) },
  }
  if (inv.kind === 'departure') {
    inventoryRows.push({ ...base, reservationDeparture: { __KEY: keyOf(res) } })
  } else {
    inventoryRows.push({ ...base, reservationArrival: { __KEY: keyOf(res) } })
  }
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
  const photoJoinPorts = forkJoinPorts(2)
  const agencyJoinPorts = forkJoinPorts(2)
  const empInfoJoinPorts = forkJoinPorts(2)
  const carJoinPorts = forkJoinPorts(3)
  const bookingJoinPorts = forkJoinPorts(7)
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
        notes: 'Same presets as dataInitSingleton.generate.',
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
        notes:
          'Parallel waves by $rel_ deps; parent indexes prefetched; CSV photos skipped (loaded next).',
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
      'listPhotoDeps',
      'query',
      { x: col(8), y: 0 },
      {
        name: 'List photo targets',
        notes: 'Color + OptionAvailable for loadColorPhotos / loadOptionPhotos.',
        config: {
          queries: [
            { port: 'Color', dataClass: 'Color', filter: '', top: 200 },
            { port: 'OptionAvailable', dataClass: 'OptionAvailable', filter: '', top: 200 },
          ],
        },
      }
    ),
    node(
      'joinPhotoDeps',
      'opForkJoin',
      { x: col(9), y: 0 },
      {
        name: 'Join photo targets',
        inputs: photoJoinPorts.inputs,
        outputs: photoJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'buildCatalogPhotos',
      'evaluate',
      { x: col(10), y: 0 },
      {
        name: 'Build catalog photos',
        notes: 'Same paths as loadColorPhotos / loadOptionPhotos.',
        config: { code: BUILD_CATALOG_PHOTOS },
      }
    ),
    node(
      'applyColorPhotos',
      'create',
      { x: col(11), y: row(-0.5) },
      {
        name: 'Load color photos',
        config: {
          dataClass: 'Color',
          entities: '{{inputs.in.colorRows}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'applyOptionPhotos',
      'create',
      { x: col(11), y: row(0.5) },
      {
        name: 'Load option photos',
        config: {
          dataClass: 'OptionAvailable',
          entities: '{{inputs.in.optionRows}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'joinPhotos',
      'opForkJoin',
      { x: col(12), y: 0 },
      {
        name: 'Join photo loads',
        inputs: forkJoinPorts(2).inputs,
        outputs: forkJoinPorts(2).outputs,
        config: {},
      }
    ),
    node(
      'listAgencyDeps',
      'query',
      { x: col(13), y: 0 },
      {
        name: 'List agencies + employees',
        notes: 'updateAgencies: assign managers.',
        config: {
          queries: [
            { port: 'Agency', dataClass: 'Agency', filter: '', top: 500 },
            { port: 'Employee', dataClass: 'Employee', filter: '', top: '{{vars.employees}}' },
          ],
        },
      }
    ),
    node(
      'joinAgencyDeps',
      'opForkJoin',
      { x: col(14), y: 0 },
      {
        name: 'Join agency deps',
        inputs: agencyJoinPorts.inputs,
        outputs: agencyJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'buildAgencyManagers',
      'evaluate',
      { x: col(15), y: 0 },
      {
        name: 'Build agency managers',
        config: { code: BUILD_AGENCY_MANAGERS },
      }
    ),
    node(
      'updateAgencies',
      'create',
      { x: col(16), y: 0 },
      {
        name: 'Update agencies',
        config: {
          dataClass: 'Agency',
          entities: '{{inputs.in}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'listEmpInfoDeps',
      'query',
      { x: col(17), y: 0 },
      {
        name: 'List emp info deps',
        notes: 'updateEmployeesInfos: photos + agencies.',
        config: {
          queries: [
            { port: 'Employee', dataClass: 'Employee', filter: '', top: '{{vars.employees}}' },
            { port: 'Agency', dataClass: 'Agency', filter: '', top: 500 },
          ],
        },
      }
    ),
    node(
      'joinEmpInfoDeps',
      'opForkJoin',
      { x: col(18), y: 0 },
      {
        name: 'Join emp info deps',
        inputs: empInfoJoinPorts.inputs,
        outputs: empInfoJoinPorts.outputs,
        config: {},
      }
    ),
    node(
      'buildEmployeeInfos',
      'evaluate',
      { x: col(19), y: 0 },
      {
        name: 'Build employee infos',
        notes: 'updateEmployeesInfos: photos + agencies (face dirs listed in parallel).',
        config: { code: BUILD_EMPLOYEE_INFOS },
      }
    ),
    node(
      'updateEmployees',
      'create',
      { x: col(20), y: 0 },
      {
        name: 'Update employees',
        config: {
          dataClass: 'Employee',
          entities: '{{inputs.in}}',
          fields: {},
          count: 1,
        },
      }
    ),
    node(
      'listCarDeps',
      'query',
      { x: col(21), y: 0 },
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
      { x: col(22), y: 0 },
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
      { x: col(23), y: 0 },
      {
        name: 'Build cars',
        notes: 'Reads forkJoin pages from item (inbound / inputs.in).',
        config: { code: BUILD_CARS },
      }
    ),
    node(
      'createCars',
      'create',
      { x: col(24), y: 0 },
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
      { x: col(25), y: 0 },
      {
        name: 'List booking deps',
        notes: 'All cars (same as createBookings); tops match size vars.',
        config: {
          queries: [
            { port: 'Car', dataClass: 'Car', filter: '', top: '{{vars.cars}}' },
            { port: 'Customer', dataClass: 'Customer', filter: '', top: '{{vars.customers}}' },
            { port: 'Agency', dataClass: 'Agency', filter: '', top: 500 },
            { port: 'Status', dataClass: 'Status', filter: '', top: 20 },
            { port: 'OptionAvailable', dataClass: 'OptionAvailable', filter: '', top: 100 },
            { port: 'DefectiveElement', dataClass: 'DefectiveElement', filter: '', top: 100 },
            { port: 'Employee', dataClass: 'Employee', filter: '', top: '{{vars.employees}}' },
          ],
        },
      }
    ),
    node(
      'joinBookingDeps',
      'opForkJoin',
      { x: col(26), y: 0 },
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
      { x: col(27), y: 0 },
      {
        name: 'Build bookings',
        notes: 'item = [cars, customers, agencies, statuses, options, elements, employees].',
        config: { code: BUILD_BOOKINGS },
      }
    ),
    node(
      'createReservations',
      'create',
      { x: col(28), y: 0 },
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
      { x: col(29), y: 0 },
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
      { x: col(30), y: 0 },
      {
        name: 'Link options + inventories',
        config: { code: LINK_OPTIONS },
      }
    ),
    node(
      'createChosenOptions',
      'create',
      { x: col(31), y: row(-0.5) },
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
      { x: col(31), y: row(0.5) },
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
      { x: col(32), y: 0 },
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
      { x: col(33), y: 0 },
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
      { x: col(34), y: 0 },
      {
        name: 'Build defects',
        notes: 'item = [createForkJoin, linkPlan].',
        config: { code: BUILD_DEFECTS },
      }
    ),
    node(
      'createDefects',
      'create',
      { x: col(35), y: 0 },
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
      { x: col(36), y: 0 },
      { name: 'Summary', config: { code: SUMMARY } }
    ),
    node(
      'timing',
      'timing',
      { x: col(37), y: 0 },
      {
        name: 'Timeline',
        config: {
          title: 'Demo seed timeline',
          level: 'info',
          sort: 'duration',
          includePending: false,
        },
      }
    ),
    node(
      'done',
      'log',
      { x: col(38), y: 0 },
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
    edge('e3', 'purgeAll', 'csvCatalog', TABLES_TO_DROP[0]),
    ...catalogEdges,
    edge('e4j', 'joinCatalog', 'genCustomers'),
    edge('e4k', 'joinCatalog', 'genEmployees'),
    edge('e5a', 'genCustomers', 'joinPeople', 'stdout', 'in'),
    edge('e5b', 'genEmployees', 'joinPeople', 'stdout', 'in2'),
    edge('e6', 'joinPeople', 'listPhotoDeps'),
    edge('e6a', 'listPhotoDeps', 'joinPhotoDeps', 'Color', 'in'),
    edge('e6b', 'listPhotoDeps', 'joinPhotoDeps', 'OptionAvailable', 'in2'),
    edge('e6c', 'joinPhotoDeps', 'buildCatalogPhotos'),
    edge('e6d', 'buildCatalogPhotos', 'applyColorPhotos'),
    edge('e6e', 'buildCatalogPhotos', 'applyOptionPhotos'),
    edge('e6f', 'applyColorPhotos', 'joinPhotos', 'stdout', 'in'),
    edge('e6g', 'applyOptionPhotos', 'joinPhotos', 'stdout', 'in2'),
    edge('e7', 'joinPhotos', 'listAgencyDeps'),
    edge('e7a', 'listAgencyDeps', 'joinAgencyDeps', 'Agency', 'in'),
    edge('e7b', 'listAgencyDeps', 'joinAgencyDeps', 'Employee', 'in2'),
    edge('e7c', 'joinAgencyDeps', 'buildAgencyManagers'),
    edge('e7d', 'buildAgencyManagers', 'updateAgencies'),
    edge('e8', 'updateAgencies', 'listEmpInfoDeps'),
    edge('e8a', 'listEmpInfoDeps', 'joinEmpInfoDeps', 'Employee', 'in'),
    edge('e8b', 'listEmpInfoDeps', 'joinEmpInfoDeps', 'Agency', 'in2'),
    edge('e8c', 'joinEmpInfoDeps', 'buildEmployeeInfos'),
    edge('e8d', 'buildEmployeeInfos', 'updateEmployees'),
    edge('e9', 'updateEmployees', 'listCarDeps'),
    edge('e9a', 'listCarDeps', 'joinCarDeps', 'CarModel', 'in'),
    edge('e9b', 'listCarDeps', 'joinCarDeps', 'Color', 'in2'),
    edge('e9c', 'listCarDeps', 'joinCarDeps', 'Agency', 'in3'),
    edge('e10', 'joinCarDeps', 'buildCars'),
    edge('e11', 'buildCars', 'createCars'),
    edge('e12', 'createCars', 'listBookingDeps'),
    edge('e12a', 'listBookingDeps', 'joinBookingDeps', 'Car', 'in'),
    edge('e12b', 'listBookingDeps', 'joinBookingDeps', 'Customer', 'in2'),
    edge('e12c', 'listBookingDeps', 'joinBookingDeps', 'Agency', 'in3'),
    edge('e12d', 'listBookingDeps', 'joinBookingDeps', 'Status', 'in4'),
    edge('e12e', 'listBookingDeps', 'joinBookingDeps', 'OptionAvailable', 'in5'),
    edge('e12f', 'listBookingDeps', 'joinBookingDeps', 'DefectiveElement', 'in6'),
    edge('e12g', 'listBookingDeps', 'joinBookingDeps', 'Employee', 'in7'),
    edge('e13', 'joinBookingDeps', 'buildBookings'),
    edge('e14', 'buildBookings', 'createReservations'),
    edge('e15a', 'createReservations', 'linkCreated', 'stdout', 'in'),
    edge('e15b', 'buildBookings', 'linkCreated', 'stdout', 'in2'),
    edge('e16', 'linkCreated', 'linkOptions'),
    edge('e17a', 'linkOptions', 'createChosenOptions'),
    edge('e17b', 'linkOptions', 'createInventories'),
    edge('e18a', 'createChosenOptions', 'joinCreates', 'stdout', 'in'),
    edge('e18b', 'createInventories', 'joinCreates', 'stdout', 'in2'),
    edge('e19a', 'joinCreates', 'pairDefects', 'stdout', 'in'),
    edge('e19b', 'linkOptions', 'pairDefects', 'stdout', 'in2'),
    edge('e20', 'pairDefects', 'buildDefects'),
    edge('e21', 'buildDefects', 'createDefects'),
    edge('e22', 'createDefects', 'summary'),
    edge('e23', 'summary', 'timing'),
    edge('e24', 'timing', 'done'),
  ]

  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id,
    name: 'Demo data',
    description:
      'Purge, import catalog CSVs from trusted folder dataInit, then mirror dataInitSingleton.generate (people, photos, agencies, cars, bookings) via REST.',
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
