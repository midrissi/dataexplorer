import type { FlowDocument } from '../types'
import { createEvaluateLogicFlow } from './evaluate-logic'
import { createFilesFlow } from './files'
import { createHttpInfoFlow } from './http-info'
import { createOperatorsFlow } from './operators'
import { createOperatorsAccumulateFlow } from './operators-accumulate'
import { createOperatorsCombineFlow } from './operators-combine'
import { createOperatorsSliceFlow } from './operators-slice'
import { createQueryDataFlow } from './query-data'

export const FLOW_TEMPLATE_KINDS = [
  'operators',
  'operators-combine',
  'operators-accumulate',
  'operators-slice',
  'evaluate-logic',
  'query-data',
  'http-info',
  'files',
] as const

export type FlowTemplateKind = (typeof FLOW_TEMPLATE_KINDS)[number]

export function isFlowTemplateKind(value: string): value is FlowTemplateKind {
  return (FLOW_TEMPLATE_KINDS as readonly string[]).includes(value)
}

/** Build a fresh showcase flow document for the library / empty canvas. */
export function createFlowTemplate(kind: FlowTemplateKind): FlowDocument {
  switch (kind) {
    case 'operators':
      return createOperatorsFlow()
    case 'operators-combine':
      return createOperatorsCombineFlow()
    case 'operators-accumulate':
      return createOperatorsAccumulateFlow()
    case 'operators-slice':
      return createOperatorsSliceFlow()
    case 'evaluate-logic':
      return createEvaluateLogicFlow()
    case 'query-data':
      return createQueryDataFlow()
    case 'http-info':
      return createHttpInfoFlow()
    case 'files':
      return createFilesFlow()
    default: {
      const _exhaustive: never = kind
      return _exhaustive
    }
  }
}

export { createEvaluateLogicFlow } from './evaluate-logic'
export { createFilesFlow } from './files'
export { createHttpInfoFlow, createPingInfoFlow } from './http-info'
export { createOperatorsFlow } from './operators'
export { createOperatorsAccumulateFlow } from './operators-accumulate'
export { createOperatorsCombineFlow } from './operators-combine'
export { createOperatorsSliceFlow } from './operators-slice'
export { createQueryDataFlow } from './query-data'
