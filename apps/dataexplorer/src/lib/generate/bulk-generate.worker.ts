import { prepareEnvFromRequest, type BulkPrepareRequest, type BulkPrepareResponse } from './protocol'
import { prepareRowsChunk, prepareTemplateChunk } from './prepare-rows'

self.onmessage = (event: MessageEvent<BulkPrepareRequest>) => {
  const req = event.data
  const ctx = prepareEnvFromRequest(req)
  const result: BulkPrepareResponse =
    req.mode === 'template'
      ? prepareTemplateChunk(req.template, req.count, ctx)
      : prepareRowsChunk(req.rows, ctx)
  self.postMessage(result)
}
