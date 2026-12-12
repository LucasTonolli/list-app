import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PairDeviceScreen from '../PairDeviceScreen.vue'
import { apiError } from '@/test/helpers'

function mountScreen(onPair = vi.fn().mockResolvedValue(undefined)) {
  const wrapper = mount(PairDeviceScreen, { props: { onPair }, attachTo: document.body })
  return { wrapper, onPair, input: wrapper.get<HTMLInputElement>('[data-test="pairing-code-input"]') }
}

describe('PairDeviceScreen', () => {
  it('formata o código colado e envia a versão normalizada', async () => {
    const { wrapper, onPair, input } = mountScreen()

    await input.setValue(' k7mq 2xpa ')
    expect(input.element.value).toBe('K7MQ-2XPA')

    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(onPair).toHaveBeenCalledWith('K7MQ2XPA')
  })

  it('valida tamanho e caracteres excluídos sem chamar a API', async () => {
    const { wrapper, onPair, input } = mountScreen()

    await input.setValue('K7MQ')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-test="pairing-code-error"]').text()).toContain('8 caracteres')

    await input.setValue('K7MQ2XP0')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('[data-test="pairing-code-error"]').text()).toContain('0 e 1')
    expect(onPair).not.toHaveBeenCalled()
  })

  it('422 mostra a mensagem única junto ao campo e preserva o valor', async () => {
    const onPair = vi.fn().mockRejectedValue(apiError(422, 'The selected code is invalid.'))
    const { wrapper, input } = mountScreen(onPair)

    await input.setValue('K7MQ2XPA')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[data-test="pairing-code-error"]').text()).toContain(
      'O código informado não é válido',
    )
    expect(input.element.value).toBe('K7MQ-2XPA')
    expect(input.attributes('aria-invalid')).toBe('true')
  })
})
