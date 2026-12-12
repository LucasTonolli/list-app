import { describe, expect, it } from 'vitest'
import {
  formatPairingCode,
  hasExcludedPairingChars,
  isValidPairingCode,
  normalizePairingCode,
} from '../pairingCode'

describe('pairingCode', () => {
  it('normaliza maiúsculas, remove espaços e hífens e limita a 8 caracteres', () => {
    expect(normalizePairingCode(' k7mq-2xpa ')).toBe('K7MQ2XPA')
    expect(normalizePairingCode('k7mq 2xpa')).toBe('K7MQ2XPA')
    expect(normalizePairingCode('K7MQ2XPAZZ')).toBe('K7MQ2XPA')
  })

  it('formata como XXXX-XXXX, inclusive durante a digitação', () => {
    expect(formatPairingCode('k7mq2xpa')).toBe('K7MQ-2XPA')
    expect(formatPairingCode('k7m')).toBe('K7M')
    expect(formatPairingCode('k7mq2')).toBe('K7MQ-2')
  })

  it('valida tamanho e alfabeto (sem 0, O, 1 e I)', () => {
    expect(isValidPairingCode('k7mq-2xpa')).toBe(true)
    expect(isValidPairingCode('K7MQ2XP')).toBe(false)
    expect(isValidPairingCode('K7MQ2XP0')).toBe(false)
    expect(isValidPairingCode('K7MQ2XPO')).toBe(false)
    expect(hasExcludedPairingChars('K1MQ2XPA')).toBe(true)
    expect(hasExcludedPairingChars('K7MQ2XPA')).toBe(false)
  })
})
