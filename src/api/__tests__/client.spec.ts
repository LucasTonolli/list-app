import { describe, expect, it } from 'vitest'
import client, { getApiErrorMessage, getApiErrorStatus, getApiRootUrl } from '../client'
import { apiError } from '@/test/helpers'

describe('api client', () => {
  it('rejeita preservando status e mensagem da API', async () => {
    const request = client.get('/qualquer', {
      adapter: async () => {
        throw apiError(409, 'O dono não pode sair da lista.')
      },
    })

    const error = await request.catch((e: unknown) => e)
    expect(getApiErrorStatus(error)).toBe(409)
    expect(getApiErrorMessage(error)).toBe('O dono não pode sair da lista.')
  })

  it('monta a raiz da API sem o prefixo de versão', () => {
    expect(getApiRootUrl()).toBe('https://api.test/api')
  })
})
