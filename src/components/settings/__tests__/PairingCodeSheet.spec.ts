import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PairingCodeSheet from '../PairingCodeSheet.vue'
import { identityService } from '@/api/services/identity'

vi.mock('@/api/services/identity', () => ({
  identityService: { createPairingCode: vi.fn() },
}))

const createPairingCode = vi.mocked(identityService.createPairingCode)
const NOW = new Date('2026-12-12T12:00:00Z')

async function openSheet() {
  const wrapper = mount(PairingCodeSheet, { attachTo: document.body })
  wrapper.vm.open()
  await flushPromises()
  return wrapper
}

async function generate(wrapper: Awaited<ReturnType<typeof openSheet>>) {
  await wrapper.get('[data-test="pairing-generate"]').trigger('click')
  await flushPromises()
}

describe('PairingCodeSheet', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
    createPairingCode.mockReset()
    createPairingCode.mockResolvedValue({ code: 'K7MQ2XPA', expiresAt: '2026-12-12T12:05:00Z' })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('não gera código ao abrir', async () => {
    const wrapper = await openSheet()
    expect(createPairingCode).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="pairing-info"]').text()).toContain('5 minutos')
  })

  it('mostra o código formatado e a contagem a partir de expires_at', async () => {
    createPairingCode.mockResolvedValue({ code: 'K7MQ2XPA', expiresAt: '2026-12-12T12:03:00Z' })
    const wrapper = await openSheet()
    await generate(wrapper)

    expect(wrapper.get('[data-test="pairing-code"]').text()).toBe('K7MQ-2XPA')
    expect(wrapper.get('[data-test="pairing-countdown"]').text()).toContain('3:00')

    await vi.advanceTimersByTimeAsync(61_000)
    expect(wrapper.get('[data-test="pairing-countdown"]').text()).toContain('1:59')
  })

  it('ao expirar mostra "Código expirado", tira o copiar e não gera outro sozinho', async () => {
    const wrapper = await openSheet()
    await generate(wrapper)

    await vi.advanceTimersByTimeAsync(5 * 60_000 + 1000)

    expect(wrapper.get('[data-test="pairing-expired"]').text()).toContain('Código expirado')
    expect(wrapper.find('[data-test="pairing-countdown"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="pairing-copy"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="pairing-generate"]').text()).toContain('Gerar novo código')
    expect(createPairingCode).toHaveBeenCalledTimes(1)
  })

  it('pede confirmação antes de invalidar um código ativo', async () => {
    const wrapper = await openSheet()
    await generate(wrapper)

    await wrapper.get('[data-test="pairing-regenerate"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('O código atual deixará de funcionar')
    await wrapper.get('[data-test="confirm-cancel"]').trigger('click')
    await flushPromises()
    expect(createPairingCode).toHaveBeenCalledTimes(1)

    createPairingCode.mockResolvedValue({ code: 'ABCD2345', expiresAt: '2026-12-12T12:05:00Z' })
    await wrapper.get('[data-test="pairing-regenerate"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-test="confirm-accept"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="pairing-code"]').text()).toBe('ABCD-2345')
  })

  it('descarta o código ao fechar', async () => {
    const wrapper = await openSheet()
    await generate(wrapper)
    wrapper.vm.close()
    await wrapper.get('dialog').trigger('close')

    expect(wrapper.find('[data-test="pairing-code"]').exists()).toBe(false)
  })
})
