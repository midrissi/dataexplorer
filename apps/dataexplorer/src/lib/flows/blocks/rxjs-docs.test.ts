import { describe, expect, test } from 'bun:test'
import { OPERATOR_BLOCKS } from './operators'
import { OPERATOR_RXJS_DOCS } from './rxjs-docs'

describe('operator RxJS docs', () => {
  test('every operator block has an RxJS docs URL', () => {
    for (const block of OPERATOR_BLOCKS) {
      expect(OPERATOR_RXJS_DOCS[block.type]).toBeTruthy()
      expect(block.rxjsDocsUrl).toBe(OPERATOR_RXJS_DOCS[block.type])
    }
  })
})
