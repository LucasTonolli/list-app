import { describe, expect, it } from 'vitest'
import { AxiosError } from 'axios'
import client, { getApiErrorMessage, getApiErrorStatus, getApiRootUrl, isNetworkError } from '../client'
import { authToken, setAuthToken } from '../authToken'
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

describe('api client: token', () => {
  it('descarta o token quando a API responde 401 para ele', async () => {
    setAuthToken('1|abc')
    await client
      .get('/user', {
        // Usa o config real da requisição: é nele que o interceptor confere o token enviado.
        adapter: async (config) => {
          const response = { status: 401, statusText: '', data: {}, headers: {}, config }
          throw new AxiosError('Unauthenticated.', 'ERR_401', config, undefined, response)
        },
      })
      .catch(() => undefined)

    expect(authToken.value).toBeNull()
    expect(localStorage.getItem('token')).toBeNull()
  })

  it('não descarta um token mais novo por causa de uma resposta antiga', async () => {
    setAuthToken('1|old')
    const pending = client
      .get('/user', {
        adapter: async (config) => {
          setAuthToken('2|new')
          const response = { status: 401, statusText: '', data: {}, headers: {}, config }
          throw new AxiosError('Unauthenticated.', 'ERR_401', config, undefined, response)
        },
      })
      .catch(() => undefined)
    await pending

    expect(authToken.value).toBe('2|new')
  })

  it('mantém o token em falhas de rede', async () => {
    setAuthToken('1|abc')
    const error = await client
      .get('/user', {
        adapter: async (config) => {
          throw new AxiosError('Network Error', 'ERR_NETWORK', config)
        },
      })
      .catch((e: unknown) => e)

    expect(isNetworkError(error)).toBe(true)
    expect(authToken.value).toBe('1|abc')
  })
})
