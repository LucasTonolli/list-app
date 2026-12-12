import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import SaveList, { type SaveListPayload } from '../dialogs/SaveList.vue'
import { apiError, makeList } from '@/test/helpers'

function mountForm(onSave: (payload: SaveListPayload) => Promise<void>) {
  const wrapper = mount(SaveList, { props: { onSave }, attachTo: document.body })
  wrapper.vm.open()
  return wrapper
}

const dialogOpen = (wrapper: ReturnType<typeof mountForm>) =>
  (wrapper.get('dialog').element as HTMLDialogElement).open

describe('SaveList', () => {
  it('associa o label "Nome da lista" ao campo', () => {
    const wrapper = mountForm(vi.fn())

    const label = wrapper.get('label')
    const input = wrapper.get('[data-test="list-title-input"]')
    expect(label.text()).toBe('Nome da lista')
    expect(label.attributes('for')).toBe(input.attributes('id'))
    expect(input.attributes('placeholder')).toBe('Ex.: Compras do mês')
    expect(wrapper.get('[data-test="save-list-submit"]').text()).toBe('Criar lista')
  })

  it('mostra a validação junto ao campo quando o nome está vazio', async () => {
    const onSave = vi.fn()
    const wrapper = mountForm(onSave)

    await wrapper.get('[data-test="list-title-input"]').setValue('   ')
    await wrapper.get('form').trigger('submit')

    const input = wrapper.get('[data-test="list-title-input"]')
    expect(onSave).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="list-title-error"]').text()).toBe('Informe o nome da lista.')
    expect(input.attributes('aria-invalid')).toBe('true')
    expect(input.attributes('aria-describedby')).toBe('list-title-error')

    await input.setValue('Mercado')
    expect(wrapper.find('[data-test="list-title-error"]').exists()).toBe(false)
  })

  it('fica em loading durante a gravação e ignora submissões duplicadas', async () => {
    let finish!: () => void
    const onSave = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const wrapper = mountForm(onSave)

    await wrapper.get('[data-test="list-title-input"]').setValue('  Mercado  ')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('form').trigger('submit')

    const submit = wrapper.get('[data-test="save-list-submit"]')
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith({ title: 'Mercado', listId: null })
    expect(submit.attributes('disabled')).toBeDefined()
    expect(submit.text()).toBe('Criando...')

    finish()
    await flushPromises()
    expect(dialogOpen(wrapper)).toBe(false)
  })

  it('mantém o sheet aberto e mostra o erro da API sem perder o texto', async () => {
    const onSave = vi.fn().mockRejectedValue(apiError(422, 'O título é muito longo.'))
    const wrapper = mountForm(onSave)

    await wrapper.get('[data-test="list-title-input"]').setValue('Mercado')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(dialogOpen(wrapper)).toBe(true)
    expect(wrapper.get('[data-test="list-title-error"]').text()).toBe('O título é muito longo.')
    expect((wrapper.get('[data-test="list-title-input"]').element as HTMLInputElement).value).toBe('Mercado')
  })

  it('no modo edição envia o id da lista e mantém o texto "Salvar"', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    const wrapper = mount(SaveList, { props: { onSave } })
    wrapper.vm.openForEdit(makeList({ id: 'l-1', title: 'Viagem' }))
    await wrapper.vm.$nextTick()

    expect(wrapper.get('h2').text()).toBe('Editar lista')
    expect(wrapper.get('[data-test="save-list-submit"]').text()).toBe('Salvar')

    await wrapper.get('form').trigger('submit')
    expect(onSave).toHaveBeenCalledWith({ title: 'Viagem', listId: 'l-1' })
  })
})
