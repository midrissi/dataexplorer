import { prepareRowsChunk, prepareTemplateChunk } from './prepare-rows'
import {
  type BulkPrepareRequest,
  type BulkPrepareResponse,
  prepareEnvFromRequest,
} from './protocol'

self.onmessage = (event: MessageEvent<BulkPrepareRequest>) => {
  const req = event.data
  const ctx = prepareEnvFromRequest(req)
  const result: BulkPrepareResponse =
    req.mode === 'template'
      ? prepareTemplateChunk(req.template, req.count, ctx)
      : prepareRowsChunk(req.rows, ctx)
  self.postMessage(result)
}
