import { describe, expect, test } from 'bun:test'
import {
  chatModelSuggestions,
  filterChatModels,
  resolveChatModelEnterSelection,
} from './chat-model-select'

const models = ['gpt-4o-mini', 'gpt-4o', 'o3-mini']

describe('filterChatModels', () => {
  test('returns all models when the query is empty', () => {
    expect(filterChatModels(models, '  ')).toEqual(models)
  })

  test('matches a substring case-insensitively', () => {
    expect(filterChatModels(models, '4O')).toEqual(['gpt-4o-mini', 'gpt-4o'])
  })
})

describe('chatModelSuggestions', () => {
  test('prepends a custom value when it is not in the catalog', () => {
    expect(chatModelSuggestions(models, 'llama3')).toEqual([
      'llama3',
      ...filterChatModels(models, 'llama3'),
    ])
  })
})

describe('resolveChatModelEnterSelection', () => {
  test('uses the highlighted suggestion when the list is open', () => {
    expect(
      resolveChatModelEnterSelection({
        query: 'gpt',
        models,
        suggestions: ['gpt-4o-mini', 'gpt-4o'],
        open: true,
        activeIndex: 1,
      })
    ).toBe('gpt-4o')
  })

  test('commits a custom trimmed query when nothing matches', () => {
    expect(
      resolveChatModelEnterSelection({
        query: '  custom-model  ',
        models,
        suggestions: [],
        open: false,
        activeIndex: 0,
      })
    ).toBe('custom-model')
  })
})
