import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SimpleToast from '../ui/SimpleToast.vue'
import { useNotification } from '@/composables/useNotification'

const { toasts, showNotification, clearNotifications } = useNotification()

describe('SimpleToast', () => {
  beforeEach(() => clearNotifications())

  it('mantém as regiões de anúncio no DOM mesmo sem notificações', () => {
    const wrapper = mount(SimpleToast)

    expect(wrapper.get('[data-test="toast-region-polite"]').attributes('role')).toBe('status')
    expect(wrapper.get('[data-test="toast-region-urgent"]').attributes('role')).toBe('alert')
    expect(wrapper.findAll('[data-test="toast"]')).toHaveLength(0)
  })

  it('anuncia sucesso como status e erro como alert, com rótulo textual', async () => {
    const wrapper = mount(SimpleToast)
    showNotification('Lista criada com sucesso', 'success')
    showNotification('Erro ao remover lista', 'error')
    await wrapper.vm.$nextTick()

    const polite = wrapper.get('[data-test="toast-region-polite"]')
    const urgent = wrapper.get('[data-test="toast-region-urgent"]')
    expect(polite.text()).toContain('Sucesso: Lista criada com sucesso')
    expect(urgent.text()).toContain('Erro: Erro ao remover lista')
    expect(polite.get('[data-test="toast"]').classes()).toContain('success')
  })

  it('não move o foco ao exibir e fecha pelo botão', async () => {
    const wrapper = mount(SimpleToast, { attachTo: document.body })
    const before = document.activeElement
    showNotification('Lista atualizada com sucesso', 'success')
    await wrapper.vm.$nextTick()

    expect(document.activeElement).toBe(before)

    await wrapper.get('[aria-label="Fechar notificação"]').trigger('click')
    expect(toasts.value).toHaveLength(0)
  })
})
