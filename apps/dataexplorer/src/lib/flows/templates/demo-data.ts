import { FLOW_SCHEMA_VERSION, type FlowDocument } from '../types'

/** Bundled template: demo DB seed via dataInitSingleton helpers. */
export function createDemoDataFlow(): FlowDocument {
  const id = 'template-demo-data'
  const col = (i: number) => i * 280
  const row = (i: number) => i * 130
  return {
    schemaVersion: FLOW_SCHEMA_VERSION,
    id,
    name: 'Demo data',
    description:
      'Generate sample rental data via dataInitSingleton (CSV import, people, cars, bookings).',
    tags: ['template', 'seed', 'demo'],
    updatedAt: new Date().toISOString(),
    variables: [
      { key: 'datasetSize', value: 'Tiny' },
      { key: 'nbCars', value: '200' },
      { key: 'nbPastDays', value: '30' },
      { key: 'nbDaysFuture', value: '30' },
      { key: 'customers', value: '10000' },
      { key: 'employees', value: '1000' },
    ],
    nodes: [
      {
        id: 'start',
        type: 'manual',
        position: { x: col(0), y: 0 },
        data: {
          name: 'Start',
          config: {
            inputs: [{ key: 'datasetSize', label: 'Dataset size', defaultValue: 'Tiny' }],
          },
        },
      },
      {
        id: 'params',
        type: 'set',
        position: { x: col(1), y: 0 },
        data: {
          name: 'Use dataset variables',
          notes:
            'Edit flow variables (datasetSize → nbCars, …) or set them before run. Tiny defaults are prefilled.',
          config: {
            assignments: [
              { key: 'nbCars', value: '{{vars.nbCars}}' },
              { key: 'nbPastDays', value: '{{vars.nbPastDays}}' },
              { key: 'nbDaysFuture', value: '{{vars.nbDaysFuture}}' },
              { key: 'customers', value: '{{vars.customers}}' },
              { key: 'employees', value: '{{vars.employees}}' },
            ],
          },
        },
      },
      {
        id: 'drop',
        type: 'method',
        position: { x: col(2), y: 0 },
        data: {
          name: 'Drop all tables',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'dropAllTables',
            args: [],
            awaitJob: {
              singleton: 'dataInitSingleton',
              statusFn: 'status',
              until: 'idle',
              pollMs: 400,
            },
          },
        },
      },
      {
        id: 'csv-list',
        type: 'set',
        position: { x: col(3), y: 0 },
        data: {
          name: 'CSV import list',
          config: {
            value: JSON.stringify([
              { csv: 'CategoryAgency.csv', dataClass: 'CategoryAgency' },
              { csv: 'Region.csv', dataClass: 'Region' },
              { csv: 'Department.csv', dataClass: 'Department' },
              { csv: 'Agency.csv', dataClass: 'Agency' },
              { csv: 'CategoryCar.csv', dataClass: 'CategoryCar' },
              { csv: 'DefectCategory.csv', dataClass: 'DefectCategory' },
              { csv: 'DefectiveElement.csv', dataClass: 'DefectiveElement' },
              { csv: 'CategoryOption.csv', dataClass: 'OptionCategory' },
              { csv: 'Status.csv', dataClass: 'Status' },
              { csv: 'OptionAvailable.csv', dataClass: 'OptionAvailable' },
              { csv: 'Colors.csv', dataClass: 'Color' },
              { csv: 'CarModel.csv', dataClass: 'CarModel' },
            ]),
          },
        },
      },
      {
        id: 'csv-loop',
        type: 'for',
        position: { x: col(4), y: 0 },
        data: {
          name: 'Import CSVs',
          config: { source: 'csv-list' },
        },
      },
      {
        id: 'csv-import',
        type: 'method',
        position: { x: col(5), y: row(1) },
        data: {
          name: 'genericCSVImport',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'genericCSVImport',
            args: ['{{item.csv}}', '{{item.dataClass}}', ';'],
          },
        },
      },
      {
        id: 'employees',
        type: 'method',
        position: { x: col(5), y: 0 },
        data: {
          name: 'Generate employees',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'generatePeople',
            args: ['{{vars.employees}}', 'Employee'],
          },
        },
      },
      {
        id: 'customers',
        type: 'method',
        position: { x: col(6), y: 0 },
        data: {
          name: 'Generate customers',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'generatePeople',
            args: ['{{vars.customers}}', 'Customer'],
          },
        },
      },
      {
        id: 'opt-photos',
        type: 'method',
        position: { x: col(7), y: 0 },
        data: {
          name: 'Load option photos',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'loadOptionPhotos',
            args: [],
          },
        },
      },
      {
        id: 'color-photos',
        type: 'method',
        position: { x: col(8), y: 0 },
        data: {
          name: 'Load color photos',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'loadColorPhotos',
            args: [],
          },
        },
      },
      {
        id: 'agencies',
        type: 'method',
        position: { x: col(9), y: 0 },
        data: {
          name: 'Update agencies',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'updateAgencies',
            args: [],
          },
        },
      },
      {
        id: 'emp-info',
        type: 'method',
        position: { x: col(10), y: 0 },
        data: {
          name: 'Update employees',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'updateEmployeesInfos',
            args: [],
          },
        },
      },
      {
        id: 'cars',
        type: 'method',
        position: { x: col(11), y: 0 },
        data: {
          name: 'Create cars',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'createCars',
            args: ['{{vars.nbCars}}', '{{vars.nbPastDays}}'],
          },
        },
      },
      {
        id: 'bookings',
        type: 'method',
        position: { x: col(12), y: 0 },
        data: {
          name: 'Create bookings',
          config: {
            scope: 'singleton',
            singletonName: 'dataInitSingleton',
            methodName: 'createBookings',
            args: ['{{vars.nbDaysFuture}}'],
          },
        },
      },
      {
        id: 'done-log',
        type: 'log',
        position: { x: col(13), y: 0 },
        data: {
          name: 'Done',
          config: { message: 'Demo data generation finished', level: 'info' },
        },
      },
    ],
    edges: [
      { id: 'e0', source: 'start', target: 'params' },
      { id: 'e1', source: 'params', target: 'drop' },
      { id: 'e2', source: 'drop', target: 'csv-list' },
      { id: 'e3', source: 'csv-list', target: 'csv-loop' },
      { id: 'e4', source: 'csv-loop', target: 'csv-import', sourceHandle: 'item' },
      { id: 'e5', source: 'csv-loop', target: 'employees', sourceHandle: 'done' },
      { id: 'e6', source: 'employees', target: 'customers' },
      { id: 'e7', source: 'customers', target: 'opt-photos' },
      { id: 'e8', source: 'opt-photos', target: 'color-photos' },
      { id: 'e9', source: 'color-photos', target: 'agencies' },
      { id: 'e10', source: 'agencies', target: 'emp-info' },
      { id: 'e11', source: 'emp-info', target: 'cars' },
      { id: 'e12', source: 'cars', target: 'bookings' },
      { id: 'e13', source: 'bookings', target: 'done-log' },
    ],
  }
}
