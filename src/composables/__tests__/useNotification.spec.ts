import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNotification } from '../useNotification'

const { toasts, showNotification, dismissNotification, pauseNotification, resumeNotification, clearNotifications } =
  useNotification()

const messages = () => toasts.value.map((toast) => toast.message)

describe('useNotification', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    clearNotifications()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('empilha notificações simultâneas, cada uma com seu próprio tempo', () => {
    showNotification('Lista criada com sucesso', 'success')
    vi.advanceTimersByTime(2000)
    showNotification('Falhou', 'error')

    expect(messages()).toEqual(['Lista criada com sucesso', 'Falhou'])

    vi.advanceTimersByTime(2000) // success: 4s
    expect(messages()).toEqual(['Falhou'])

    vi.advanceTimersByTime(5000) // error: 7s
    expect(messages()).toEqual([])
  })

  it('não duplica a mesma mensagem e reinicia o tempo dela', () => {
    showNotification('Item adicionado', 'success')
    vi.advanceTimersByTime(3000)
    showNotification('Item adicionado', 'success')

    expect(toasts.value).toHaveLength(1)
    vi.advanceTimersByTime(3000)
    expect(toasts.value).toHaveLength(1)
    vi.advanceTimersByTime(1000)
    expect(toasts.value).toHaveLength(0)
  })

  it('mantém no máximo 3 visíveis, descartando a mais antiga', () => {
    ;['a', 'b', 'c', 'd'].forEach((message) => showNotification(message, 'info'))

    expect(messages()).toEqual(['b', 'c', 'd'])
  })

  it('pausa o tempo durante a leitura e retoma depois', () => {
    showNotification('Leia isto', 'success')
    const id = toasts.value[0]!.id

    vi.advanceTimersByTime(3000)
    pauseNotification(id)
    vi.advanceTimersByTime(10000)
    expect(toasts.value).toHaveLength(1)

    resumeNotification(id)
    vi.advanceTimersByTime(1000)
    expect(toasts.value).toHaveLength(0)
  })

  it('permite fechar manualmente', () => {
    showNotification('Fechar', 'warning')
    dismissNotification(toasts.value[0]!.id)

    expect(toasts.value).toHaveLength(0)
  })
})
