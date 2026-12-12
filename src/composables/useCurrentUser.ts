import { ref } from 'vue'
import { identityService } from '@/api/services/identity'

const currentUserId = ref<string | null>(null)
let pending: Promise<string | null> | null = null

/**
 * Busca (uma vez) o uuid do usuário autenticado em GET /api/user.
 * Em caso de falha devolve null e permite tentar de novo depois.
 */
function ensureCurrentUser(): Promise<string | null> {
  if (currentUserId.value) return Promise.resolve(currentUserId.value)
  if (!pending) {
    pending = identityService
      .me()
      .then((user) => {
        currentUserId.value = user.uuid
        return user.uuid
      })
      .catch((error) => {
        console.error('Erro ao buscar usuário atual', error)
        return null
      })
      .finally(() => {
        pending = null
      })
  }
  return pending
}

export function useCurrentUser() {
  return {
    currentUserId,
    ensureCurrentUser,
  }
}
