import { computed, ref } from 'vue'
import { identityService } from '@/api/services/identity'
import type { CurrentUser } from '@/types/models/CurrentUser'

const currentUser = ref<CurrentUser | null>(null)
const currentUserId = computed(() => currentUser.value?.uuid ?? null)
let pending: Promise<string | null> | null = null

function setCurrentUser(user: CurrentUser) {
  currentUser.value = { ...user }
}

function clearCurrentUser() {
  currentUser.value = null
}

/**
 * Garante o uuid do usuário autenticado (GET /api/user), normalmente já carregado pela sessão.
 * Em caso de falha devolve null e permite tentar de novo depois.
 */
function ensureCurrentUser(): Promise<string | null> {
  if (currentUser.value) return Promise.resolve(currentUser.value.uuid)
  if (!pending) {
    pending = identityService
      .me()
      .then((user) => {
        setCurrentUser(user)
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
    currentUser,
    currentUserId,
    ensureCurrentUser,
    setCurrentUser,
    clearCurrentUser,
  }
}
