import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError } from '@/test/helpers'

vi.mock('@/api/services/identity', () => ({
  identityService: {
    create: vi.fn(),
    me: vi.fn(),
    updateMe: vi.fn(),
    pair: vi.fn(),
    createPairingCode: vi.fn(),
  },
}))

/** O estado da sessão é de módulo: cada teste importa uma cópia nova com o localStorage já preparado. */
async function load(token: string | null) {
  vi.resetModules()
  localStorage.clear()
  if (token) localStorage.setItem('token', token)
  const { identityService } = await import('@/api/services/identity')
  const { useAuth } = await import('../useAuth')
  const { useCurrentUser } = await import('../useCurrentUser')
  const { authToken } = await import('@/api/authToken')
  return { auth: useAuth(), user: useCurrentUser(), authToken, service: vi.mocked(identityService) }
}

function networkError() {
  return new AxiosError('Network Error', 'ERR_NETWORK', { headers: new AxiosHeaders() })
}

describe('useAuth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('sem token fica anônimo e não chama a API', async () => {
    const { auth, service } = await load(null)
    expect(await auth.initSession()).toBe('anonymous')
    expect(service.me).not.toHaveBeenCalled()
  })

  it('com token válido carrega a identidade', async () => {
    const { auth, user, service } = await load('1|abc')
    service.me.mockResolvedValue({ uuid: 'u-1', displayName: 'Maria' })

    expect(await auth.initSession()).toBe('authenticated')
    expect(user.currentUser.value).toEqual({ uuid: 'u-1', displayName: 'Maria' })
  })

  it('token rejeitado (401) volta ao acesso inicial', async () => {
    const { auth, service, authToken } = await load('1|abc')
    service.me.mockImplementation(async () => {
      authToken.value = null // o interceptor limpa o token no 401
      throw apiError(401, 'Unauthenticated.')
    })

    expect(await auth.initSession()).toBe('anonymous')
  })

  it.each([
    ['falha de rede', networkError()],
    ['erro do servidor', apiError(500)],
  ])('%s não descarta o token', async (_label, error) => {
    const { auth, service } = await load('1|abc')
    service.me.mockRejectedValue(error)

    expect(await auth.initSession()).toBe('unavailable')
    expect(localStorage.getItem('token')).toBe('1|abc')
  })

  it('cria identidade, persiste o token e carrega o usuário', async () => {
    const { auth, service } = await load(null)
    service.create.mockResolvedValue({ token: '2|new' })
    service.me.mockResolvedValue({ uuid: 'u-2', displayName: null })

    expect(await auth.createIdentity()).toBe('authenticated')
    expect(service.create).toHaveBeenCalledWith(undefined)
    expect(localStorage.getItem('token')).toBe('2|new')
  })

  it('pareia o aparelho e persiste o token recebido', async () => {
    const { auth, service } = await load(null)
    service.pair.mockResolvedValue({ token: '3|paired' })
    service.me.mockResolvedValue({ uuid: 'u-1', displayName: 'Pai' })

    expect(await auth.pairDevice('K7MQ2XPA')).toBe('authenticated')
    expect(service.pair).toHaveBeenCalledWith('K7MQ2XPA')
    expect(localStorage.getItem('token')).toBe('3|paired')
  })

  it('atualiza o apelido no estado global', async () => {
    const { auth, user, service } = await load('1|abc')
    service.updateMe.mockResolvedValue({ uuid: 'u-1', displayName: 'Pai' })

    await auth.updateDisplayName('Pai')
    expect(service.updateMe).toHaveBeenCalledWith('Pai')
    expect(user.currentUser.value?.displayName).toBe('Pai')
  })
})
