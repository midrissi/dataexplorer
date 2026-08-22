import { CLIENT_ONLY_NODE_TYPES, EXECUTABLE_NODE_TYPES } from '../types'
import { aiBlock } from './ai'
import { csvBlock } from './csv'
import { createBlock, generateBlock, purgeBlock, queryBlock, updateBlock } from './data'
import { delayBlock } from './delay'
import { endBlock } from './end'
import { evaluateBlock } from './evaluate'
import { fileBlock } from './file'
import { forBlock } from './for'
import { httpBlock } from './http'
import { ifBlock } from './if'
import { INPUT_BLOCKS } from './inputs'
import { logBlock } from './log'
import { manualBlock } from './manual'
import { methodBlock } from './method'
import { noteBlock } from './note'
import { OPERATOR_BLOCKS } from './operators'
import { __resetFlowBlockRegistryForTests, registerFlowBlock } from './registry'
import { repeatEachBlock } from './repeat-each'
import { setBlock } from './set'
import { timingBlock } from './timing'
import type { FlowBlockDefinition } from './types'

const BUILTIN_BLOCKS: FlowBlockDefinition[] = [
  manualBlock,
  endBlock,
  ...INPUT_BLOCKS,
  noteBlock,
  logBlock,
  timingBlock,
  delayBlock,
  setBlock,
  repeatEachBlock,
  ifBlock,
  forBlock,
  evaluateBlock,
  methodBlock,
  httpBlock,
  fileBlock,
  createBlock,
  generateBlock,
  updateBlock,
  queryBlock,
  purgeBlock,
  csvBlock,
  aiBlock,
  ...OPERATOR_BLOCKS,
]

let builtinsRegistered = false

/** Register all shipped flow blocks (idempotent unless `force`). */
export function registerBuiltinFlowBlocks(options: { force?: boolean } = {}): void {
  if (builtinsRegistered && !options.force) return
  for (const block of BUILTIN_BLOCKS) {
    registerFlowBlock(block, { allowOverride: true })
  }
  builtinsRegistered = true
}

/** Re-register builtins so HMR picks up updated block definitions. */
export function refreshBuiltinFlowBlocks(): void {
  registerBuiltinFlowBlocks({ force: true })
}

/** Tests: clear registry and allow builtins to register again. */
export function __resetBuiltinFlowBlocksForTests(): void {
  builtinsRegistered = false
  __resetFlowBlockRegistryForTests()
}

registerBuiltinFlowBlocks()

// Vite HMR: keep the registry in sync with edited block modules.
if (import.meta.hot) {
  import.meta.hot.accept(() => {
    refreshBuiltinFlowBlocks()
  })
}

export {
  __resetFlowBlockRegistryForTests,
  defaultConfigForType,
  defaultPortsForType,
  getFlowBlock,
  getFlowNodeTypes,
  isClientOnlyFlowNodeType,
  isExecutableFlowNodeType,
  isFlowBlockRegistered,
  isValidFlowBlockTypeId,
  listFlowBlocks,
  listPaletteBlocks,
  registerFlowBlock,
  unregisterFlowBlock,
} from './registry'
export type {
  FlowBlockAccent,
  FlowBlockCategory,
  FlowBlockDefinition,
  FlowBlockEditorProps,
  FlowBlockExecCtx,
  FlowBlockExecResult,
  FlowBlockHost,
  FlowBlockStreamCtx,
  RegisterFlowBlockOptions,
} from './types'

/** Re-sync legacy Sets after a test registry reset + re-register. */
export function syncLegacyFlowNodeTypeSets(): void {
  EXECUTABLE_NODE_TYPES.clear()
  CLIENT_ONLY_NODE_TYPES.clear()
  for (const block of BUILTIN_BLOCKS) {
    if (block.executable !== false) EXECUTABLE_NODE_TYPES.add(block.type)
    if (block.clientOnly) CLIENT_ONLY_NODE_TYPES.add(block.type)
  }
}
