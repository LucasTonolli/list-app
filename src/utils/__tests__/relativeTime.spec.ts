import { describe, expect, it } from 'vitest'
import { formatRelativeTime } from '../relativeTime'

describe('formatRelativeTime', () => {
  const now = new Date('2026-01-01T12:00:00Z')

  it('formata datas futuras', () => {
    expect(formatRelativeTime('2026-01-01T15:00:00Z', now)).toBe('em 3 horas')
    expect(formatRelativeTime('2026-01-04T12:00:00Z', now)).toBe('em 3 dias')
  })

  it('formata datas passadas', () => {
    expect(formatRelativeTime('2026-01-01T11:55:00Z', now)).toBe('há 5 minutos')
  })
})
