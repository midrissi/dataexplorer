import { parseLoggedBody } from './console-redact'

type PayloadRequest = {
  text: string
  contentType: string
  truncated: boolean
}

self.onmessage = (event: MessageEvent<PayloadRequest>) => {
  const { text, contentType, truncated } = event.data
  const body = parseLoggedBody(text, contentType, truncated)
  self.postMessage({ body })
}
