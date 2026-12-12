import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ListActionsMenu from '../lists/ListActionsMenu.vue'
import { useLists } from '@/composables/useLists'
import { useNotification } from '@/composables/useNotification'
import { listService } from '@/api/services/lists'
import { itemService } from '@/api/services/item'
import { apiError, makeList } from '@/test/helpers'
import type { ListItem } from '@/types/models/ListItem'

vi.mock('@/api/services/lists', () => ({
  listService: { getById: vi.fn() },
}))

vi.mock('@/api/services/item', () => ({
  itemService: { uncheckAll: vi.fn(), deleteCompleted: vi.fn() },
}))

const svc = vi.mocked(itemService)
const LIST_ID = 'list-1'

function makeItem(id: string, checked: boolean, version = 1): ListItem {
  return {
    id, listId: LIST_ID, name: id, description: null, checked, version,
    createdAt: '', updatedAt: '', lockedAt: null, lockedBy: null,
  }
}

async function mountMenu(items: ListItem[]) {
  vi.mocked(listService.getById).mockResolvedValueOnce(makeList({ id: LIST_ID, items }))
  await useLists().fetchListById(LIST_ID, { force: true })
  const list = useLists().getListById(LIST_ID)!
  return mount(ListActionsMenu, { props: { list }, attachTo: document.body })
}

async function openMenu(wrapper: Awaited<ReturnType<typeof mountMenu>>) {
  await wrapper.get('[data-test="action-menu-trigger"]').trigger('click')
  await flushPromises()
}

const toastMessages = () => useNotification().toasts.value.map(t => t.message)

describe('ListActionsMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useLists().resetLists()
    useNotification().clearNotifications()
  })

  it('desabilita as ações em massa quando não há itens concluídos', async () => {
    const wrapper = await mountMenu([makeItem('a', false)])
    await openMenu(wrapper)

    const uncheck = wrapper.get('[data-test="action-uncheck-all"]')
    const remove = wrapper.get('[data-test="action-delete-completed"]')
    expect(uncheck.attributes('aria-disabled')).toBe('true')
    expect(remove.attributes('aria-disabled')).toBe('true')
    expect(uncheck.text()).toContain('Nenhum item concluído')

    await uncheck.trigger('click')
    expect(svc.uncheckAll).not.toHaveBeenCalled()
  })

  it('mostra a quantidade de concluídos e desmarca sem confirmação, usando a contagem da API', async () => {
    const wrapper = await mountMenu([makeItem('a', true), makeItem('b', true), makeItem('c', false)])
    svc.uncheckAll.mockResolvedValue({
      count: 3,
      items: [makeItem('a', false, 2), makeItem('b', false, 2), makeItem('c', false)],
    })
    await openMenu(wrapper)

    const uncheck = wrapper.get('[data-test="action-uncheck-all"]')
    expect(uncheck.text()).toContain('2 itens concluídos')
    await uncheck.trigger('click')
    await flushPromises()

    expect(svc.uncheckAll).toHaveBeenCalledWith(LIST_ID)
    expect(toastMessages()).toContain('3 itens desmarcados')
    expect(useLists().getListById(LIST_ID)!.items.every(i => !i.checked)).toBe(true)
  })

  it('informa quando nenhum item precisava ser desmarcado', async () => {
    const wrapper = await mountMenu([makeItem('a', true)])
    svc.uncheckAll.mockResolvedValue({ count: 0, items: [makeItem('a', false, 2)] })
    await openMenu(wrapper)
    await wrapper.get('[data-test="action-uncheck-all"]').trigger('click')
    await flushPromises()

    expect(toastMessages()).toContain('Nenhum item precisava ser desmarcado')
  })

  it('só exclui após confirmação; cancelar não chama a API', async () => {
    const wrapper = await mountMenu([makeItem('a', true), makeItem('b', false)])
    svc.deleteCompleted.mockResolvedValue({ count: 1, items: [makeItem('b', false)] })

    await openMenu(wrapper)
    await wrapper.get('[data-test="action-delete-completed"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('#confirm-title').text()).toBe('Excluir itens concluídos?')
    expect(wrapper.get('#confirm-message').text()).toContain('O item concluído será removido da lista.')
    await wrapper.get('[data-test="confirm-cancel"]').trigger('click')
    await flushPromises()
    expect(svc.deleteCompleted).not.toHaveBeenCalled()

    await openMenu(wrapper)
    await wrapper.get('[data-test="action-delete-completed"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="confirm-accept"]').text()).toBe('Excluir itens')
    await wrapper.get('[data-test="confirm-accept"]').trigger('click')
    await flushPromises()

    expect(svc.deleteCompleted).toHaveBeenCalledWith(LIST_ID)
    expect(toastMessages()).toContain('1 item excluído')
    expect(useLists().getListById(LIST_ID)!.items.map(i => i.id)).toEqual(['b'])
  })

  it('mantém os itens e avisa em caso de falha', async () => {
    const items = [makeItem('a', true)]
    const wrapper = await mountMenu(items)
    svc.uncheckAll.mockRejectedValue(apiError(500))
    await openMenu(wrapper)
    await wrapper.get('[data-test="action-uncheck-all"]').trigger('click')
    await flushPromises()

    expect(toastMessages()).toContain('Não foi possível desmarcar os itens. Tente novamente.')
    expect(useLists().getListById(LIST_ID)!.items).toEqual(items)
  })
})
