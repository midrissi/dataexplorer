/** RxJS API pages for operator blocks that wrap a named RxJS API. */

const OP = 'https://rxjs.dev/api/operators/'
const FN = 'https://rxjs.dev/api/index/function/'

function op(name: string): string {
  return `${OP}${name}`
}

function fn(name: string): string {
  return `${FN}${name}`
}

/** Docs URL by flow block type. Omitted types have no RxJS page in the tooltip. */
export const OPERATOR_RXJS_DOCS: Record<string, string> = {
  opMap: op('map'),
  opScan: op('scan'),
  opReduce: op('reduce'),
  opConcatMap: op('concatMap'),
  opMergeMap: op('mergeMap'),
  opSwitchMap: op('switchMap'),
  opExhaustMap: op('exhaustMap'),
  opBufferCount: op('bufferCount'),
  opBufferTime: op('bufferTime'),
  opPairwise: op('pairwise'),
  opToArray: op('toArray'),
  opFilter: op('filter'),
  opTake: op('take'),
  opTakeLast: op('takeLast'),
  opTakeWhile: op('takeWhile'),
  opSkip: op('skip'),
  opSkipWhile: op('skipWhile'),
  opDistinct: op('distinctUntilChanged'),
  opDebounce: op('debounceTime'),
  opThrottle: op('throttleTime'),
  opSample: op('sampleTime'),
  opAudit: op('auditTime'),
  opFirst: op('first'),
  opLast: op('last'),
  opElementAt: op('elementAt'),
  opIgnoreElements: op('ignoreElements'),
  opMerge: fn('merge'),
  opCombineLatest: fn('combineLatest'),
  opConcat: fn('concat'),
  opZip: fn('zip'),
  opWithLatestFrom: op('withLatestFrom'),
  opStartWith: op('startWith'),
  opRace: fn('race'),
  opForkJoin: fn('forkJoin'),
  opTap: op('tap'),
  opDelay: op('delay'),
  opTimeout: op('timeout'),
  opDefaultIfEmpty: op('defaultIfEmpty'),
  opCount: op('count'),
  opMax: op('max'),
  opMin: op('min'),
  opEvery: op('every'),
  opCatchError: op('catchError'),
  opRetry: op('retry'),
}

export function rxjsDocsUrlForBlockType(type: string): string | undefined {
  return OPERATOR_RXJS_DOCS[type]
}
