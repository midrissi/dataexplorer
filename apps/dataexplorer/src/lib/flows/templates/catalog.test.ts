import { describe, expect, it } from 'bun:test'
import { layoutFlowDocumentHorizontal } from '../layout'
import { NOTE_GUIDE_GAP, NOTE_GUIDE_WIDTH } from '../note-size'
import { createFlowTemplate, FLOW_TEMPLATE_KINDS } from './catalog'

describe('flow template guide notes', () => {
  for (const kind of FLOW_TEMPLATE_KINDS) {
    it(`${kind}: places the guide left of Start without overlap`, () => {
      const laid = layoutFlowDocumentHorizontal(createFlowTemplate(kind))
      const guide = laid.nodes.find((n) => n.id === 'guide')
      const start = laid.nodes.find((n) => n.id === 'start')
      expect(guide).toBeDefined()
      expect(start).toBeDefined()
      if (!guide || !start) return

      const width = guide.width ?? 0
      const height = guide.height ?? 0
      expect(width).toBe(NOTE_GUIDE_WIDTH)
      expect(height).toBeGreaterThan(360)
      expect(guide.position.x + width + NOTE_GUIDE_GAP).toBeLessThanOrEqual(start.position.x)
      expect(guide.position.y).toBe(start.position.y)

      const config = guide.data.config as { text?: string }
      const text = config.text ?? ''
      expect(text.length).toBeGreaterThan(400)
    })
  }
})
