import { describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ListSelector from '../dialogs/ListSelector.vue'
import { makeList, makeRouter } from '@/test/helpers'

const lists = [
  makeList({ id: 'a', title: 'Mercado' }),
  makeList({ id: 'b', title: 'Viagem' }),
]

async function mountSelector(currentListId: string | undefined = 'a') {
  const router = makeRouter()
  router.push('/lists/a')
  await router.isReady()
  const wrapper = mount(ListSelector, {
    props: { lists, currentListId },
    global: { plugins: [router] },
    attachTo: document.body,
  })
  wrapper.vm.open()
  return { wrapper, router }
}

function rows(wrapper: Awaited<ReturnType<typeof mountSelector>>['wrapper']) {
  return wrapper.findAll('[data-test="selector-row"]')
}

describe('ListSelector', () => {
  it('indica a lista selecionada', async () => {
    const { wrapper } = await mountSelector('b')

    const [first, second] = rows(wrapper)
    expect(first!.get('[data-test="selector-select"]').attributes('aria-current')).toBeUndefined()
    expect(second!.get('[data-test="selector-select"]').attributes('aria-current')).toBe('true')
    expect(second!.classes()).toContain('active')
  })

  it('seleciona a lista pela área principal da linha', async () => {
    const { wrapper } = await mountSelector()

    await rows(wrapper)[1]!.get('[data-test="selector-select"]').trigger('click')

    expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ id: 'b' })
  })

  it('abrir o menu de ações não seleciona a lista', async () => {
    const { wrapper } = await mountSelector()
    const row = rows(wrapper)[1]!

    await row.get('[data-test="action-menu-trigger"]').trigger('click')
    await flushPromises()

    expect(row.find('[role="menu"]').exists()).toBe(true)
    expect(row.get('[data-test="action-menu-trigger"]').attributes('aria-expanded')).toBe('true')
    expect(wrapper.emitted('select')).toBeUndefined()
  })

  it('"Editar lista" emite edit com o id da lista', async () => {
    const { wrapper } = await mountSelector()
    const row = rows(wrapper)[1]!

    await row.get('[data-test="action-menu-trigger"]').trigger('click')
    await flushPromises()
    await row.get('[data-test="action-edit"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([['b']])
    expect(wrapper.emitted('select')).toBeUndefined()
    expect(row.find('[role="menu"]').exists()).toBe(false)
  })

  it('"Excluir lista" pede confirmação antes de emitir remove', async () => {
    const { wrapper } = await mountSelector()
    const row = rows(wrapper)[0]!

    await row.get('[data-test="action-menu-trigger"]').trigger('click')
    await flushPromises()
    await row.get('[data-test="action-remove"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('remove')).toBeUndefined()
    expect(wrapper.get('[data-test="confirm-remove"]').text()).toContain('Mercado')

    await wrapper.get('[data-test="confirm-remove-accept"]').trigger('click')

    expect(wrapper.emitted('remove')).toEqual([['a']])
    expect(wrapper.find('[data-test="confirm-remove"]').exists()).toBe(false)
  })

  it('Esc fecha apenas o menu e devolve o foco ao gatilho', async () => {
    const { wrapper } = await mountSelector()
    const row = rows(wrapper)[0]!
    const trigger = row.get('[data-test="action-menu-trigger"]')

    await trigger.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(row.get('[data-test="action-edit"]').element)

    await row.get('[role="menu"]').trigger('keydown', { key: 'Escape' })

    expect(row.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger.element)
  })

  it('setas navegam entre os itens do menu', async () => {
    const { wrapper } = await mountSelector()
    const row = rows(wrapper)[0]!

    await row.get('[data-test="action-menu-trigger"]').trigger('keydown', { key: 'ArrowDown' })
    await flushPromises()
    const menu = row.get('[role="menu"]')
    expect(document.activeElement).toBe(row.get('[data-test="action-edit"]').element)

    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row.get('[data-test="action-remove"]').element)

    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row.get('[data-test="action-edit"]').element)
  })

  it('"Todas as listas" leva para a tela inicial', async () => {
    const { wrapper, router } = await mountSelector()

    const link = wrapper.get('[data-test="all-lists-link"]')
    expect(link.text()).toBe('Todas as listas')
    await link.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('lists-index')
  })
})
