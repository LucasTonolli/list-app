import { describe, expect, it } from 'vitest'
import { pluralize } from '../pluralize'

describe('pluralize', () => {
  it('usa o singular apenas para 1', () => {
    expect(pluralize(0, 'item', 'itens')).toBe('0 itens')
    expect(pluralize(1, 'item', 'itens')).toBe('1 item')
    expect(pluralize(2, 'item', 'itens')).toBe('2 itens')
  })
})
