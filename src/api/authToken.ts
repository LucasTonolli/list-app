import { ref } from 'vue'

const STORAGE_KEY = 'token'

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    // Armazenamento indisponível (modo privado restrito, por exemplo): segue sem sessão.
    return null
  }
}

/**
 * Token da identidade, fonte única para o client HTTP e para a sessão (useAuth).
 * Fica fora dos composables para o interceptor do axios ler e limpar sem depender do Vue.
 */
export const authToken = ref<string | null>(readStoredToken())

export function setAuthToken(token: string): void {
  authToken.value = token
  try {
    localStorage.setItem(STORAGE_KEY, token)
  } catch {
    // Sem persistência a sessão vale até a página ser fechada.
  }
}

export function clearAuthToken(): void {
  authToken.value = null
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nada a remover.
  }
}
