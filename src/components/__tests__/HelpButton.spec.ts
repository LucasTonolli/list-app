import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import HelpButton from '../help/HelpButton.vue'
import { makeRouter } from '@/test/helpers'
import { useTour } from '@/composables/useTour'

const { startTour, stopTour } = vi.hoisted(() => ({ startTour: vi.fn(), stopTour: vi.fn() }))

vi.mock('@/composables/useTour', async () => {
  const { ref } = await import('vue')
  return { useTour: () => ({ isLoading: ref(false), isActive: ref(false), startTour, stopTour }) }
})

const tour = () => []

async function mountButton() {
  const router = makeRouter()
  router.push('/lists/a')
  await router.isReady()
  const wrapper = mount(HelpButton, { props: { tour }, global: { plugins: [router] }, attachTo: document.body })
  return { wrapper, router }
}

describe('HelpButton', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => useTour().stopTour())

  it('tem nome acessível e inicia o tour da tela devolvendo o foco a ele mesmo', async () => {
    const { wrapper } = await mountButton()
    const button = wrapper.get('[data-tour="help-button"]')

    expect(button.attributes('aria-label')).toBe('Ajuda sobre esta tela')
    await button.trigger('click')

    expect(startTour).toHaveBeenCalledWith(tour, { returnFocus: button.element })
  })

  it('encerra o tour ao trocar de rota (inclusive de uma lista para outra)', async () => {
    const { router } = await mountButton()
    stopTour.mockClear()

    await router.push('/lists/b')
    await flushPromises()

    expect(stopTour).toHaveBeenCalled()
  })

  it('encerra o tour ao ser desmontado', async () => {
    const { wrapper } = await mountButton()
    stopTour.mockClear()
    wrapper.unmount()

    expect(stopTour).toHaveBeenCalled()
  })
})
