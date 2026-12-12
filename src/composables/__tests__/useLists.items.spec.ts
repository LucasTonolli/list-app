import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLists, LIST_BUSY_MESSAGE } from '@/composables/useLists'
import { listService } from '@/api/services/lists'
import { itemService } from '@/api/services/item'
import { makeList } from '@/test/helpers'
import type { ListItem } from '@/types/models/ListItem'
import type { List } from '@/types/models/List'

vi.mock('@/api/services/lists', () => ({
  listService: { getById: vi.fn() },
}))

vi.mock('@/api/services/item', () => ({
  itemService: {
    toggleItem: vi.fn(),
    updateItem: vi.fn(),
    addItem: vi.fn(),
    deleteItem: vi.fn(),
    uncheckAll: vi.fn(),
    deleteCompleted: vi.fn(),
  },
}))

const getById = vi.mocked(listService.getById)
const svc = vi.mocked(itemService)

const LIST_ID = 'list-1'

function makeItem(overrides: Partial<ListItem> = {}): ListItem {
  return {
    id: 'item-1',
    listId: LIST_ID,
    name: 'Arroz',
    description: null,
    checked: false,
    version: 1,
    createdAt: '',
    updatedAt: '',
    lockedAt: null,
    lockedBy: null,
    ...overrides,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function seed(items: ListItem[]) {
  getById.mockResolvedValueOnce(makeList({ id: LIST_ID, items, itemsCount: items.length }))
  await useLists().fetchListById(LIST_ID, { force: true })
}

const currentItems = () => useLists().getListById(LIST_ID)!.items

describe('useLists — itens e ações em massa', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useLists().resetLists()
  })

  it('desmarcar concluídos substitui os itens pelo retorno da API, preservando version, sem GET', async () => {
    await seed([makeItem({ id: 'a', checked: true, version: 3 }), makeItem({ id: 'b' })])
    const fresh = [makeItem({ id: 'a', checked: false, version: 4 }), makeItem({ id: 'b' })]
    svc.uncheckAll.mockResolvedValue({ count: 1, items: fresh })

    const count = await useLists().uncheckAllItems(LIST_ID)

    expect(count).toBe(1)
    expect(currentItems()).toEqual(fresh)
    expect(currentItems()[0]!.version).toBe(4)
    expect(getById).toHaveBeenCalledTimes(1) // só o seed
  })

  it('excluir concluídos mantém só os itens retornados e atualiza a contagem', async () => {
    await seed([makeItem({ id: 'a', checked: true }), makeItem({ id: 'b' })])
    svc.deleteCompleted.mockResolvedValue({ count: 1, items: [makeItem({ id: 'b' })] })

    const count = await useLists().deleteCompletedItems(LIST_ID)

    expect(count).toBe(1)
    expect(currentItems().map(i => i.id)).toEqual(['b'])
    expect(useLists().getListById(LIST_ID)!.itemsCount).toBe(1)
  })

  it('falha na ação em massa preserva o estado anterior', async () => {
    const items = [makeItem({ id: 'a', checked: true })]
    await seed(items)
    svc.deleteCompleted.mockRejectedValue(new Error('falhou'))

    await expect(useLists().deleteCompletedItems(LIST_ID)).rejects.toThrow('falhou')
    expect(currentItems()).toEqual(items)
    expect(useLists().isBulkPending(LIST_ID)).toBe(false)
  })

  it('um polling iniciado antes da ação em massa não sobrescreve o resultado dela', async () => {
    await seed([makeItem({ id: 'a', checked: true, version: 1 })])

    const poll = deferred<List>()
    getById.mockReturnValueOnce(poll.promise)
    const polling = useLists().fetchListById(LIST_ID)

    const fresh = [makeItem({ id: 'a', checked: false, version: 2 })]
    svc.uncheckAll.mockResolvedValue({ count: 1, items: fresh })
    await useLists().uncheckAllItems(LIST_ID)

    poll.resolve(makeList({ id: LIST_ID, title: 'Novo título', items: [makeItem({ id: 'a', checked: true, version: 1 })] }))
    await polling

    expect(currentItems()).toEqual(fresh)
    expect(useLists().getListById(LIST_ID)!.title).toBe('Novo título')
  })

  it('descarta a resposta de um toggle se o item foi excluído em massa no meio do caminho', async () => {
    await seed([makeItem({ id: 'a', checked: true }), makeItem({ id: 'b' })])
    const toggle = deferred<ListItem>()
    svc.toggleItem.mockReturnValue(toggle.promise)
    const toggling = useLists().toggleItem(LIST_ID, 'a')

    // A lista é atualizada por fora (ex.: reconciliação) sem o item "a".
    getById.mockResolvedValueOnce(makeList({ id: LIST_ID, items: [makeItem({ id: 'b' })] }))
    await useLists().fetchListById(LIST_ID, { force: true })

    toggle.resolve(makeItem({ id: 'a', checked: false, version: 2 }))
    await toggling

    expect(currentItems().map(i => i.id)).toEqual(['b'])
  })

  it('descarta resposta de item com versão mais antiga que a do cache', async () => {
    await seed([makeItem({ id: 'a', version: 5, name: 'Atual' })])
    svc.toggleItem.mockResolvedValue(makeItem({ id: 'a', version: 4, name: 'Antigo', checked: true }))

    await useLists().toggleItem(LIST_ID, 'a')

    expect(currentItems()[0]).toMatchObject({ version: 5, name: 'Atual' })
  })

  it('envia a versão atual do item na edição, sem incrementá-la', async () => {
    await seed([makeItem({ id: 'a', version: 7 })])
    svc.updateItem.mockResolvedValue(makeItem({ id: 'a', version: 8, name: 'Feijão' }))

    await useLists().updateItem(LIST_ID, 'a', 'Feijão', null)

    expect(svc.updateItem).toHaveBeenCalledWith(LIST_ID, 'a', { name: 'Feijão', description: null, version: 7 })
    expect(currentItems()[0]!.version).toBe(8)
  })

  it('bloqueia ação em massa com mutação de item pendente e vice-versa', async () => {
    await seed([makeItem({ id: 'a', checked: true })])

    const toggle = deferred<ListItem>()
    svc.toggleItem.mockReturnValue(toggle.promise)
    const toggling = useLists().toggleItem(LIST_ID, 'a')
    await expect(useLists().uncheckAllItems(LIST_ID)).rejects.toThrow(LIST_BUSY_MESSAGE)
    toggle.resolve(makeItem({ id: 'a', checked: false, version: 2 }))
    await toggling

    const bulk = deferred<{ count: number; items: ListItem[] }>()
    svc.deleteCompleted.mockReturnValue(bulk.promise)
    const deleting = useLists().deleteCompletedItems(LIST_ID)
    expect(useLists().isBulkPending(LIST_ID)).toBe(true)
    await expect(useLists().toggleItem(LIST_ID, 'a')).rejects.toThrow(LIST_BUSY_MESSAGE)
    bulk.resolve({ count: 0, items: currentItems() })
    await deleting
    expect(useLists().isBulkPending(LIST_ID)).toBe(false)
  })
})
