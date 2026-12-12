import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import BulkAddItems from '../dialogs/BulkAddItems.vue'
import { useLists } from '@/composables/useLists'
import { listService } from '@/api/services/lists'
import { itemService } from '@/api/services/item'
import { apiError, makeList } from '@/test/helpers'

vi.mock('@/api/services/lists', () => ({
  listService: { getById: vi.fn() },
}))

vi.mock('@/api/services/item', () => ({
  itemService: { bulkAddItems: vi.fn() },
}))

const bulkAdd = vi.mocked(itemService.bulkAddItems)
const LIST_ID = 'list-1'

async function mountSheet() {
  vi.mocked(listService.getById).mockResolvedValueOnce(makeList({ id: LIST_ID }))
  await useLists().fetchListById(LIST_ID, { force: true })
  const wrapper = mount(BulkAddItems, { props: { listId: LIST_ID }, attachTo: document.body })
  wrapper.vm.open()
  await flushPromises()
  return wrapper
}

const tagTexts = (wrapper: Awaited<ReturnType<typeof mountSheet>>) =>
  wrapper.findAll('[data-test="tag"]').map(t => t.text())

describe('BulkAddItems', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useLists().resetLists()
  })

  it('cria chips com Enter, vírgula e botão explícito, mantendo duplicados', async () => {
    const wrapper = await mountSheet()
    const input = wrapper.get('[data-test="bulk-input"]')

    await input.setValue('Arroz')
    await input.trigger('keydown', { key: 'Enter' })
    await input.setValue('Feijão,')
    await input.setValue('Arroz')
    await wrapper.get('[data-test="bulk-add-chip"]').trigger('click')

    expect(tagTexts(wrapper)).toEqual(['Arroz', 'Feijão', 'Arroz'])
    expect(wrapper.get('[data-test="bulk-submit"]').text()).toBe('Adicionar 3 itens')
  })

  it('colar vários itens separados por vírgula ou linha cria todos os chips', async () => {
    const wrapper = await mountSheet()
    const input = wrapper.get('[data-test="bulk-input"]')
    const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => 'Leite\nCafé, Pão\n\n' } })
    input.element.dispatchEvent(event)
    await flushPromises()

    expect(tagTexts(wrapper)).toEqual(['Leite', 'Café', 'Pão'])
  })

  it('Backspace com campo vazio remove o último chip', async () => {
    const wrapper = await mountSheet()
    const input = wrapper.get('[data-test="bulk-input"]')
    await input.setValue('A, B,')
    await input.setValue('')
    await input.trigger('keydown', { key: 'Backspace' })

    expect(tagTexts(wrapper)).toEqual(['A'])
  })

  it('o rótulo conta o texto pendente e o envio inclui o último item digitado', async () => {
    bulkAdd.mockResolvedValue([])
    const wrapper = await mountSheet()
    const submit = wrapper.get('[data-test="bulk-submit"]')
    expect(submit.text()).toBe('Adicionar itens')
    expect(submit.attributes('disabled')).toBeDefined()

    const input = wrapper.get('[data-test="bulk-input"]')
    await input.setValue('Arroz,')
    await input.setValue('Feijão')
    expect(submit.text()).toBe('Adicionar 2 itens')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(bulkAdd).toHaveBeenCalledWith(LIST_ID, { items: [{ name: 'Arroz' }, { name: 'Feijão' }] })
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(false)
  })

  it('em caso de erro mantém os chips e mostra o erro no formulário', async () => {
    bulkAdd.mockRejectedValue(apiError(422, 'Nome inválido.'))
    const wrapper = await mountSheet()
    await wrapper.get('[data-test="bulk-input"]').setValue('Arroz')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(tagTexts(wrapper)).toEqual(['Arroz'])
    expect(wrapper.get('[data-test="bulk-error"]').text()).toContain('Nome inválido.')
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
  })
})
