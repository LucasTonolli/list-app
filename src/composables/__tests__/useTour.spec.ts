import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { Config } from 'driver.js'
import { TOUR_EMPTY_MESSAGE, TOUR_START_ERROR, useTour } from '../useTour'
import { useNotification } from '../useNotification'
import { tourStep } from '@/tours/types'

interface FakeDriver {
  config: Config
  active: boolean
  drive: Mock<() => void>
  destroy: Mock<() => void>
  isActive: () => boolean
}

const { instances, driverFactory } = vi.hoisted(() => {
  const instances: FakeDriver[] = []
  const driverFactory = vi.fn((config: Config) => {
    const instance: FakeDriver = {
      config,
      active: false,
      drive: vi.fn(() => { instance.active = true }),
      destroy: vi.fn(() => {
        instance.active = false
        config.onDestroyed?.(undefined, {} as never, {} as never)
      }),
      isActive: () => instance.active,
    }
    instances.push(instance)
    return instance
  })
  return { instances, driverFactory }
})

vi.mock('driver.js', () => ({ driver: driverFactory }))

const tour = () => [
  tourStep('first', 'Primeira', 'Texto 1'),
  tourStep('missing', 'Inexistente', 'Não deve aparecer'),
  tourStep('second', 'Segunda', 'Texto 2'),
]

function addTarget(name: string) {
  const el = document.createElement('button')
  el.dataset.tour = name
  document.body.append(el)
  return el
}

describe('useTour', () => {
  beforeEach(() => {
    instances.length = 0
    driverFactory.mockClear()
    useNotification().clearNotifications()
    document.body.innerHTML = ''
    // jsdom não faz layout: considera visível todo elemento conectado.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (this: HTMLElement) {
      return (this.isConnected ? [{}] : []) as unknown as DOMRectList
    })
    addTarget('first')
    addTarget('second')
  })

  afterEach(() => {
    useTour().stopTour()
    vi.restoreAllMocks()
  })

  it('inicia com as etapas visíveis e a configuração em português', async () => {
    const { startTour, isActive } = useTour()
    await startTour(tour)

    expect(driverFactory).toHaveBeenCalledTimes(1)
    const config = instances[0]!.config
    expect(config.steps?.map((s) => s.popover?.title)).toEqual(['Primeira', 'Segunda'])
    expect(config).toMatchObject({
      nextBtnText: 'Próximo',
      prevBtnText: 'Anterior',
      doneBtnText: 'Concluir',
      closeBtnLabel: 'Fechar tutorial',
      progressText: 'Etapa {{current}} de {{total}}',
      allowClose: true,
      disableActiveInteraction: true,
    })
    expect(instances[0]!.drive).toHaveBeenCalled()
    expect(isActive.value).toBe(true)
  })

  it('não abre um segundo tour enquanto um está carregando ou ativo', async () => {
    const { startTour } = useTour()
    const first = startTour(tour)
    const second = startTour(tour)
    await Promise.all([first, second])
    await startTour(tour)

    expect(driverFactory).toHaveBeenCalledTimes(1)
  })

  it('descarta o tour se for cancelado enquanto a biblioteca carrega', async () => {
    const { startTour, stopTour, isLoading } = useTour()
    const pending = startTour(tour)
    expect(isLoading.value).toBe(true)
    stopTour()
    await pending
    await flushPromises()

    expect(driverFactory).not.toHaveBeenCalled()
    expect(isLoading.value).toBe(false)
  })

  it('avisa quando nenhuma etapa está disponível', async () => {
    document.body.innerHTML = ''
    await useTour().startTour(tour)

    expect(driverFactory).not.toHaveBeenCalled()
    expect(useNotification().toasts.value.map((t) => t.message)).toContain(TOUR_EMPTY_MESSAGE)
  })

  it('mostra erro e permite nova tentativa quando a inicialização falha', async () => {
    const { startTour, isActive, isLoading } = useTour()
    driverFactory.mockImplementationOnce(() => { throw new Error('boom') })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    await startTour(tour)
    expect(useNotification().toasts.value.map((t) => t.message)).toContain(TOUR_START_ERROR)
    expect(isActive.value).toBe(false)
    expect(isLoading.value).toBe(false)

    await startTour(tour)
    expect(instances).toHaveLength(1)
    expect(isActive.value).toBe(true)
  })

  it('devolve o foco ao botão de origem quando o usuário fecha o tour', async () => {
    const origin = addTarget('origin')
    await useTour().startTour(tour, { returnFocus: origin })

    instances[0]!.destroy()
    await flushPromises()

    expect(useTour().isActive.value).toBe(false)
    expect(document.activeElement).toBe(origin)
  })

  it('stopTour destrói a instância ativa', async () => {
    const { startTour, stopTour, isActive } = useTour()
    await startTour(tour)
    stopTour()

    expect(instances[0]!.destroy).toHaveBeenCalled()
    expect(isActive.value).toBe(false)
  })
})
