import { readonly, ref, watch } from 'vue'
import { identityService } from '@/api/services/identity'
import { authToken, setAuthToken } from '@/api/authToken'
import { getApiErrorStatus } from '@/api/client'
import { useCurrentUser } from './useCurrentUser'
import { useLists } from './useLists'

/**
 * - checking: há token e a identidade está sendo validada.
 * - anonymous: sem token (ou token rejeitado): mostra o acesso inicial.
 * - authenticated: identidade carregada.
 * - unavailable: não deu para validar (rede/servidor); o token é mantido.
 */
export type SessionStatus = 'checking' | 'anonymous' | 'authenticated' | 'unavailable'

const status = ref<SessionStatus>(authToken.value ? 'checking' : 'anonymous')
const { setCurrentUser, clearCurrentUser } = useCurrentUser()

/** Valida o token atual em GET /api/user, sem passar pelo estado "checking". */
async function resolveSession(): Promise<SessionStatus> {
  if (!authToken.value) {
    status.value = 'anonymous'
    return status.value
  }
  try {
    setCurrentUser(await identityService.me())
    status.value = 'authenticated'
  } catch (error) {
    // 401: o interceptor já descartou o token. Qualquer outra falha é tratada como temporária.
    status.value = getApiErrorStatus(error) === 401 || !authToken.value ? 'anonymous' : 'unavailable'
  }
  return status.value
}

async function initSession(): Promise<SessionStatus> {
  if (authToken.value) status.value = 'checking'
  return resolveSession()
}

async function createIdentity(displayName?: string): Promise<SessionStatus> {
  const { token } = await identityService.create(displayName)
  setAuthToken(token)
  return resolveSession()
}

async function pairDevice(code: string): Promise<SessionStatus> {
  const { token } = await identityService.pair(code)
  setAuthToken(token)
  return resolveSession()
}

async function updateDisplayName(displayName: string | null): Promise<void> {
  setCurrentUser(await identityService.updateMe(displayName))
}

// Token rejeitado durante o uso (401 em qualquer requisição): volta ao acesso inicial.
watch(authToken, (token) => {
  if (token) return
  status.value = 'anonymous'
  clearCurrentUser()
  useLists().resetLists()
})

export function useAuth() {
  return {
    status: readonly(status),
    initSession,
    createIdentity,
    pairDevice,
    updateDisplayName,
  }
}
