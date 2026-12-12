import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ListsIndex from '../ListsIndex.vue'
import { listService } from '@/api/services/lists'
import { useLists } from '@/composables/useLists'
import { apiError, makeList, makeRouter } from '@/test/helpers'

vi.mock('@/api/services/lists', () => ({
  listService: {
    getLists: vi.fn(),
  },
}))

const getLists = vi.mocked(listService.getLists)

const owned = makeList({ id: 'owned-1', title: 'Minha lista', role: 'owner', sharedWith: 1 })
const shared = makeList({ id: 'shared-1', title: 'Lista do amigo', role: 'editor', sharedWith: 3 })

async function mountIndex() {
  const router = makeRouter()
  router.push('/')
  await router.isReady()
  const wrapper = mount(ListsIndex, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

function cardTitles(wrapper: Awaited<ReturnType<typeof mountIndex>>) {
  return wrapper.findAll('.card h3').map((h) => h.text())
}

describe('ListsIndex', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    getLists.mockResolvedValueOnce([owned, shared])
    await useLists().fetchLists()
  })

  it('mostra todas as listas e marca as compartilhadas', async () => {
    const wrapper = await mountIndex()

    expect(cardTitles(wrapper)).toEqual(['Minha lista', 'Lista do amigo'])
    const badges = wrapper.findAll('[data-test="shared-badge"]')
    expect(badges).toHaveLength(1)
    expect(wrapper.findAll('.card')[1]!.text()).toContain('Compartilhada')
  })

  it('usa rótulos curtos nos filtros', async () => {
    const wrapper = await mountIndex()

    expect(wrapper.findAll('[role="tab"]').map((tab) => tab.text())).toEqual([
      'Todas',
      'Minhas',
      'Compartilhadas',
    ])
  })

  it('pluraliza a quantidade de itens no card', async () => {
    getLists.mockResolvedValueOnce([
      makeList({ id: 'a', title: 'Zero', itemsCount: 0 }),
      makeList({ id: 'b', title: 'Um', itemsCount: 1 }),
      makeList({ id: 'c', title: 'Dois', itemsCount: 2 }),
    ])
    await useLists().fetchLists()
    const wrapper = await mountIndex()

    const metas = wrapper.findAll('.card .meta').map((meta) => meta.text())
    expect(metas).toEqual(['0 itens', '1 item', '2 itens'])
  })

  it('abre a lista ao clicar no card', async () => {
    const wrapper = await mountIndex()
    const router = (wrapper.vm as unknown as { $router: ReturnType<typeof makeRouter> }).$router

    await wrapper.findAll('.card-link')[1]!.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.fullPath).toBe('/lists/shared-1')
  })

  it('emite create-list pelo botão do cabeçalho', async () => {
    const wrapper = await mountIndex()

    await wrapper.get('[data-test="header-create-list"]').trigger('click')

    expect(wrapper.emitted('create-list')).toHaveLength(1)
  })

  it('filtra "Minhas" usando filter=owned', async () => {
    const wrapper = await mountIndex()
    getLists.mockResolvedValueOnce([owned])

    await wrapper.get('[data-test="filter-owned"]').trigger('click')
    await flushPromises()

    expect(getLists).toHaveBeenLastCalledWith('owned')
    expect(cardTitles(wrapper)).toEqual(['Minha lista'])
  })

  it('filtra "Compartilhadas" usando filter=shared', async () => {
    const wrapper = await mountIndex()
    getLists.mockResolvedValueOnce([shared])

    await wrapper.get('[data-test="filter-shared"]').trigger('click')
    await flushPromises()

    expect(getLists).toHaveBeenLastCalledWith('shared')
    expect(cardTitles(wrapper)).toEqual(['Lista do amigo'])
  })

  it('mostra estado vazio do filtro', async () => {
    const wrapper = await mountIndex()
    getLists.mockResolvedValueOnce([])

    await wrapper.get('[data-test="filter-shared"]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-test="filter-empty"]').text()).toBe(
      'Nenhuma lista compartilhada com você',
    )
  })

  it('mostra erro do filtro e permite tentar de novo', async () => {
    const wrapper = await mountIndex()
    getLists.mockRejectedValueOnce(apiError(422, 'O filtro selecionado é inválido.'))

    await wrapper.get('[data-test="filter-owned"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="filter-error"]').text()).toContain(
      'O filtro selecionado é inválido.',
    )

    getLists.mockResolvedValueOnce([owned])
    await wrapper.get('[data-test="filter-error"] button').trigger('click')
    await flushPromises()
    expect(cardTitles(wrapper)).toEqual(['Minha lista'])
  })

  it('mostra o estado vazio quando não há nenhuma lista', async () => {
    getLists.mockResolvedValueOnce([])
    await useLists().fetchLists()
    const wrapper = await mountIndex()

    const empty = wrapper.get('[data-test="empty-state"]')
    expect(empty.get('h1').text()).toBe('Crie sua primeira lista')
    expect(empty.text()).toContain('Organize suas tarefas, compras e ideias em listas personalizadas.')
    expect(wrapper.find('[data-test="initial-loading"]').exists()).toBe(false)
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)

    await wrapper.get('[data-test="empty-create-list"]').trigger('click')
    expect(wrapper.emitted('create-list')).toHaveLength(1)
  })

  it('filtro sem resultados não mostra o estado vazio inicial', async () => {
    const wrapper = await mountIndex()
    getLists.mockResolvedValueOnce([])

    await wrapper.get('[data-test="filter-owned"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-test="empty-state"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="filter-empty"]').text()).toBe('Você ainda não criou nenhuma lista')
  })

  it('volta para "Todas" mostrando o cache completo', async () => {
    const wrapper = await mountIndex()
    getLists.mockResolvedValueOnce([shared])
    await wrapper.get('[data-test="filter-shared"]').trigger('click')
    await flushPromises()

    await wrapper.get('[data-test="filter-all"]').trigger('click')
    await flushPromises()

    expect(cardTitles(wrapper)).toEqual(['Minha lista', 'Lista do amigo'])
  })
})
