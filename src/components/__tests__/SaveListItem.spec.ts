import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import SaveListItem, { type SaveListItemPayload } from '../dialogs/SaveListItem.vue'
import { ITEM_CONFLICT_MESSAGE } from '@/composables/useLists'

function mountForm(onSave: (payload: SaveListItemPayload) => Promise<void>) {
  const wrapper = mount(SaveListItem, { props: { onSave }, attachTo: document.body })
  wrapper.vm.open()
  return wrapper
}

const dialogOpen = (wrapper: ReturnType<typeof mountForm>) =>
  (wrapper.get('dialog').element as HTMLDialogElement).open

describe('SaveListItem', () => {
  it('usa labels associados e os textos do formulário de adição', async () => {
    const wrapper = mountForm(vi.fn())
    await flushPromises()

    const name = wrapper.get('[data-test="item-name-input"]')
    const description = wrapper.get('[data-test="item-description-input"]')
    expect(wrapper.get('#save-item-title').text()).toBe('Adicionar item')
    expect(wrapper.get(`label[for="${name.attributes('id')}"]`).text()).toBe('Nome do item')
    expect(wrapper.get(`label[for="${description.attributes('id')}"]`).text()).toBe('Descrição (opcional)')
    expect(name.attributes('placeholder')).toBe('Ex.: Arroz')
    expect(description.attributes('placeholder')).toBe('Adicione informações sobre o item')
    expect(wrapper.get('[data-test="save-item-submit"]').text()).toBe('Adicionar item')
  })

  it('valida o nome junto ao campo e envia valores sem espaços extras', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const wrapper = mountForm(onSave)

    await wrapper.get('[data-test="item-name-input"]').setValue('   ')
    await wrapper.get('form').trigger('submit')
    expect(onSave).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="item-error"]').text()).toBe('Informe o nome do item.')

    await wrapper.get('[data-test="item-name-input"]').setValue('  Arroz ')
    await wrapper.get('[data-test="item-description-input"]').setValue('   ')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(onSave).toHaveBeenCalledWith({ name: 'Arroz', description: null, itemId: null })
    expect(dialogOpen(wrapper)).toBe(false)
  })

  it('ignora submissões duplicadas durante o envio', async () => {
    let finish!: () => void
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const wrapper = mountForm(onSave)

    await wrapper.get('[data-test="item-name-input"]').setValue('Arroz')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-test="save-item-submit"]').text()).toBe('Adicionando...')
    finish()
    await flushPromises()
  })

  it('em conflito mantém o sheet aberto, com os dados e a mensagem de revisão', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error(ITEM_CONFLICT_MESSAGE))
    const wrapper = mountForm(onSave)

    await wrapper.get('[data-test="item-name-input"]').setValue('Arroz integral')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(dialogOpen(wrapper)).toBe(true)
    expect(wrapper.get('[data-test="item-error"]').text()).toBe(ITEM_CONFLICT_MESSAGE)
    expect((wrapper.get('[data-test="item-name-input"]').element as HTMLInputElement).value).toBe('Arroz integral')
  })
})
