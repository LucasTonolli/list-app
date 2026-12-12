import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import EditDisplayNameSheet from '../EditDisplayNameSheet.vue'
import { apiError } from '@/test/helpers'

async function openSheet(current: string | null, onSave = vi.fn().mockResolvedValue(undefined)) {
  const wrapper = mount(EditDisplayNameSheet, { props: { onSave } })
  wrapper.vm.open(current)
  await flushPromises()
  return { wrapper, onSave }
}

describe('EditDisplayNameSheet', () => {
  it('desabilita salvar sem alterações e envia o valor sem espaços nas pontas', async () => {
    const { wrapper, onSave } = await openSheet('Maria')
    const save = wrapper.get('[data-test="display-name-save"]')
    expect(save.attributes('disabled')).toBeDefined()

    await wrapper.get('[data-test="display-name-input"]').setValue('  Maria  ')
    expect(save.attributes('disabled')).toBeDefined()

    await wrapper.get('[data-test="display-name-input"]').setValue('  Pai ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(onSave).toHaveBeenCalledWith('Pai')
  })

  it('apagar o campo equivale a remover (null)', async () => {
    const { wrapper, onSave } = await openSheet('Maria')
    await wrapper.get('[data-test="display-name-input"]').setValue('   ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(onSave).toHaveBeenCalledWith(null)
  })

  it('"Remover apelido" só aparece com apelido e envia null', async () => {
    const empty = await openSheet(null)
    expect(empty.wrapper.find('[data-test="display-name-remove"]').exists()).toBe(false)

    const { wrapper, onSave } = await openSheet('Maria')
    await wrapper.get('[data-test="display-name-remove"]').trigger('click')
    await flushPromises()
    expect(onSave).toHaveBeenCalledWith(null)
  })

  it('em erro mantém o sheet aberto, o valor digitado e mostra a mensagem', async () => {
    const onSave = vi.fn().mockRejectedValue(apiError(422, 'O apelido deve ter no máximo 40 caracteres.'))
    const { wrapper } = await openSheet(null, onSave)
    await wrapper.get('[data-test="display-name-input"]').setValue('Ana')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.get('dialog').element.open).toBe(true)
    expect(wrapper.get<HTMLInputElement>('[data-test="display-name-input"]').element.value).toBe('Ana')
    expect(wrapper.get('[data-test="display-name-error"]').text()).toContain('no máximo 40')
  })
})
