import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ListMembers from '../ListMembers.vue'
import { listService } from '@/api/services/lists'
import { invitationService } from '@/api/services/invitations'
import { identityService } from '@/api/services/identity'
import { useLists } from '@/composables/useLists'
import { useInvitations } from '@/composables/useInvitations'
import { useNotification } from '@/composables/useNotification'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { apiError, makeList, makeRouter } from '@/test/helpers'
import type { Member } from '@/types/models/Member'
import type { ActiveInvitation } from '@/types/models/ActiveInvitation'
import type { List } from '@/types/models/List'

vi.mock('@/api/services/lists', () => ({
  listService: {
    getLists: vi.fn(),
    getMembers: vi.fn(),
    removeMember: vi.fn(),
    leave: vi.fn(),
  },
}))

vi.mock('@/api/services/invitations', () => ({
  invitationService: {
    create: vi.fn(),
    getActive: vi.fn(),
    revoke: vi.fn(),
    buildShareUrl: (listId: string, token: string) =>
      `https://app.test/lists/${listId}/invitations/${token}`,
  },
}))

vi.mock('@/api/services/identity', () => ({
  identityService: {
    me: vi.fn(),
  },
}))

const services = {
  getLists: vi.mocked(listService.getLists),
  getMembers: vi.mocked(listService.getMembers),
  removeMember: vi.mocked(listService.removeMember),
  leave: vi.mocked(listService.leave),
  getActive: vi.mocked(invitationService.getActive),
  revoke: vi.mocked(invitationService.revoke),
  create: vi.mocked(invitationService.create),
  me: vi.mocked(identityService.me),
}

const ME = 'aaaaaaaa-1111-1111-1111-111111111111'
const OTHER_OWNER = 'bbbbbbbb-2222-2222-2222-222222222222'
const EDITOR = 'cccccccc-3333-3333-3333-333333333333'
const LIST_ID = 'list-1'

const ownerMembers: Member[] = [
  { id: ME, displayName: null, role: 'owner', isOwner: true, joinedAt: '2026-02-03T16:23:31Z' },
  { id: EDITOR, displayName: null, role: 'editor', isOwner: false, joinedAt: null },
]

const editorMembers: Member[] = [
  { id: OTHER_OWNER, displayName: 'Mae', role: 'owner', isOwner: true, joinedAt: '2026-02-03T16:23:31Z' },
  { id: ME, displayName: null, role: 'editor', isOwner: false, joinedAt: '2026-02-04T10:00:00Z' },
]

const invitation: ActiveInvitation = {
  uuid: 'inv-1',
  listId: LIST_ID,
  token: 'token-1',
  maxUses: 5,
  uses: 1,
  createdAt: '2026-12-01T00:00:00Z',
  expiresAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  appUrl: `https://app.test/lists/${LIST_ID}/invitations/token-1`,
}

const { toasts, clearNotifications } = useNotification()
const lastToast = () => toasts.value[toasts.value.length - 1]

async function seedCache(list: List) {
  services.getLists.mockResolvedValueOnce([list])
  await useLists().fetchLists()
}

async function mountMembers() {
  const router = makeRouter()
  router.push(`/lists/${LIST_ID}/members`)
  await router.isReady()
  const wrapper = mount(ListMembers, { global: { plugins: [router] } })
  await flushPromises()
  return { wrapper, router }
}

async function setupAsOwner(invitations: ActiveInvitation[] = [invitation]) {
  await seedCache(makeList({ id: LIST_ID, role: 'owner', sharedWith: 2 }))
  services.getMembers.mockResolvedValue(ownerMembers)
  services.getActive.mockResolvedValue(invitations)
  return mountMembers()
}

async function setupAsEditor() {
  await seedCache(makeList({ id: LIST_ID, role: 'editor', sharedWith: 2 }))
  services.getMembers.mockResolvedValue(editorMembers)
  return mountMembers()
}

async function confirm(wrapper: VueWrapper) {
  await wrapper.get('[data-test="confirm-accept"]').trigger('click')
  await flushPromises()
}

function memberRow(wrapper: VueWrapper, id: string) {
  return wrapper.get(`[data-test="member-row"][data-member-id="${id}"]`)
}

describe('ListMembers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetAllMocks()
    services.me.mockResolvedValue({ uuid: ME, displayName: null })
    // O usuário atual é estado de módulo: sem isso o apelido de um teste vaza para o próximo.
    useCurrentUser().clearCurrentUser()
    clearNotifications()
  })

  describe('como dono', () => {
    it('mostra membros, destaca dono e "Você" e permite remover só editores', async () => {
      const { wrapper } = await setupAsOwner()

      expect(wrapper.get('[data-test="member-count"]').text()).toBe('2 membros')

      const mine = memberRow(wrapper, ME)
      expect(mine.text()).toContain('Membro aaaaaa')
      expect(mine.text()).toContain('Você')
      expect(mine.text()).toContain('Dono')
      expect(mine.find('[data-test="remove-member"]').exists()).toBe(false)

      const editor = memberRow(wrapper, EDITOR)
      expect(editor.text()).toContain('Membro cccccc')
      expect(editor.text()).not.toContain('Você')
      expect(editor.find('[data-test="remove-member"]').exists()).toBe(true)
    })

    it('mostra convites ativos e a dica de excluir, sem o botão de sair', async () => {
      const { wrapper } = await setupAsOwner()

      expect(services.getActive).toHaveBeenCalledWith(LIST_ID)
      const section = wrapper.get('[data-test="invitations-section"]')
      expect(section.text()).toContain('1/5 usos')
      expect(section.text()).toContain('Expira em 3 horas')
      expect(section.text()).toContain('Remover um membro não revoga os convites')

      expect(wrapper.find('[data-test="leave-list"]').exists()).toBe(false)
      expect(wrapper.get('[data-test="owner-hint"]').text()).toContain(
        'Para deixar de compartilhar, exclua a lista',
      )
    })

    it('mostra estados vazios', async () => {
      services.getMembers.mockResolvedValue([ownerMembers[0]!])
      await seedCache(makeList({ id: LIST_ID, role: 'owner' }))
      services.getActive.mockResolvedValue([])
      const { wrapper } = await mountMembers()

      expect(wrapper.get('[data-test="members-empty"]').text()).toBe('Só você nesta lista')
      expect(wrapper.get('[data-test="invitations-empty"]').text()).toBe('Nenhum convite ativo')
    })

    it('remove um membro após confirmação e atualiza a contagem', async () => {
      const { wrapper } = await setupAsOwner([])
      services.removeMember.mockResolvedValue()

      await memberRow(wrapper, EDITOR).get('[data-test="remove-member"]').trigger('click')
      expect(services.removeMember).not.toHaveBeenCalled()
      await confirm(wrapper)

      expect(services.removeMember).toHaveBeenCalledWith(LIST_ID, EDITOR)
      expect(wrapper.findAll('[data-test="member-row"]')).toHaveLength(1)
      expect(wrapper.get('[data-test="member-count"]').text()).toBe('1 membro')
      expect(useLists().getListById(LIST_ID)?.sharedWith).toBe(1)
      expect(lastToast()?.type).toBe('success')
    })

    it('avisa que convites ativos continuam valendo após remover', async () => {
      const { wrapper } = await setupAsOwner([invitation])
      services.removeMember.mockResolvedValue()

      await memberRow(wrapper, EDITOR).get('[data-test="remove-member"]').trigger('click')
      expect(wrapper.text()).toContain('Os convites ativos não serão revogados')
      await confirm(wrapper)

      expect(lastToast()?.message).toContain('Convites ativos ainda permitem voltar pelo link')
    })

    it('não remove quando a confirmação é cancelada', async () => {
      const { wrapper } = await setupAsOwner()

      await memberRow(wrapper, EDITOR).get('[data-test="remove-member"]').trigger('click')
      await wrapper.get('[data-test="confirm-cancel"]').trigger('click')
      await flushPromises()

      expect(services.removeMember).not.toHaveBeenCalled()
      expect(wrapper.findAll('[data-test="member-row"]')).toHaveLength(2)
    })

    it('mostra a mensagem da API em 409 ao remover', async () => {
      const { wrapper } = await setupAsOwner()
      services.removeMember.mockRejectedValue(apiError(409, 'O dono não pode ser removido.'))

      await memberRow(wrapper, EDITOR).get('[data-test="remove-member"]').trigger('click')
      await confirm(wrapper)

      expect(lastToast()).toMatchObject({
        message: 'O dono não pode ser removido.',
        type: 'error',
      })
      expect(wrapper.findAll('[data-test="member-row"]')).toHaveLength(2)
    })

    it('revoga um convite após confirmação', async () => {
      const { wrapper } = await setupAsOwner()
      services.revoke.mockResolvedValue()

      await wrapper.get('[data-test="revoke-invitation"]').trigger('click')
      await confirm(wrapper)

      expect(services.revoke).toHaveBeenCalledWith(LIST_ID, 'token-1')
      expect(wrapper.find('[data-test="invitation-row"]').exists()).toBe(false)
      expect(wrapper.get('[data-test="invitations-empty"]').text()).toBe('Nenhum convite ativo')
    })

    it('mostra a mensagem da API em 409 ao revogar', async () => {
      const { wrapper } = await setupAsOwner()
      services.revoke.mockRejectedValue(apiError(409, 'Convite já utilizado.'))

      await wrapper.get('[data-test="revoke-invitation"]').trigger('click')
      await confirm(wrapper)

      expect(lastToast()?.message).toBe('Convite já utilizado.')
      expect(wrapper.findAll('[data-test="invitation-row"]')).toHaveLength(1)
    })

    it('copia o link do app (não o share_url da API)', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined)
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
      const { wrapper } = await setupAsOwner()

      await wrapper.get('[data-test="copy-invitation"]').trigger('click')
      await flushPromises()

      expect(writeText).toHaveBeenCalledWith(invitation.appUrl)
    })

    it('recarrega os convites depois que um convite é criado', async () => {
      await setupAsOwner([])
      expect(services.getActive).toHaveBeenCalledTimes(1)

      services.create.mockResolvedValue({
        uuid: 'inv-2',
        share_url: 'https://api.test/x',
        list_uuid: LIST_ID,
        max_uses: 1,
        token: 'token-2',
        created_at: '',
        expires_at: '',
      })
      await useInvitations().createInvitation(LIST_ID, 1, 60)
      await flushPromises()

      expect(services.getActive).toHaveBeenCalledTimes(2)
    })
  })

  describe('como editor', () => {
    it('mostra "Sair da lista" e esconde remover, convites e dica do dono', async () => {
      const { wrapper } = await setupAsEditor()

      expect(memberRow(wrapper, OTHER_OWNER).text()).toContain('Mae')
      expect(memberRow(wrapper, OTHER_OWNER).text()).not.toContain('Membro bbbbbb')

      expect(memberRow(wrapper, ME).text()).toContain('Você')
      expect(memberRow(wrapper, OTHER_OWNER).text()).toContain('Dono')
      expect(wrapper.find('[data-test="remove-member"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="invitations-section"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="owner-hint"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="leave-list"]').exists()).toBe(true)
      expect(services.getActive).not.toHaveBeenCalled()
    })

    it('deriva o papel pelos membros quando o cache não tem o papel', async () => {
      await seedCache(makeList({ id: LIST_ID, role: null }))
      services.getMembers.mockResolvedValue(editorMembers)
      const { wrapper } = await mountMembers()

      expect(wrapper.find('[data-test="leave-list"]').exists()).toBe(true)
      expect(useLists().getListById(LIST_ID)?.role).toBe('editor')
    })

    it('sai da lista, invalida o cache e volta para as listas', async () => {
      const { wrapper, router } = await setupAsEditor()
      services.leave.mockResolvedValue()
      services.getLists.mockResolvedValueOnce([])

      await wrapper.get('[data-test="leave-list"]').trigger('click')
      expect(services.leave).not.toHaveBeenCalled()
      await confirm(wrapper)

      expect(services.leave).toHaveBeenCalledWith(LIST_ID)
      expect(router.currentRoute.value.name).toBe('lists-index')
      expect(useLists().getListById(LIST_ID)).toBeUndefined()
      // fetchLists foi chamado de novo depois do seed inicial
      expect(services.getLists).toHaveBeenCalledTimes(2)
      expect(lastToast()?.message).toBe('Você saiu da lista')
    })

    it('mostra a mensagem da API em 409 ao sair e continua na tela', async () => {
      const { wrapper, router } = await setupAsEditor()
      services.leave.mockRejectedValue(
        apiError(409, 'O dono não pode sair da lista. Exclua a lista.'),
      )

      await wrapper.get('[data-test="leave-list"]').trigger('click')
      await confirm(wrapper)

      expect(lastToast()?.message).toBe('O dono não pode sair da lista. Exclua a lista.')
      expect(lastToast()?.type).toBe('error')
      expect(router.currentRoute.value.name).toBe('list-members')
    })
  })

  describe('perda de acesso', () => {
    it.each([403, 404])('em %i ao carregar membros avisa e volta para as listas', async (status) => {
      await seedCache(makeList({ id: LIST_ID, role: 'editor' }))
      services.getMembers.mockRejectedValue(apiError(status))

      const { router } = await mountMembers()

      expect(router.currentRoute.value.name).toBe('lists-index')
      expect(lastToast()?.type).toBe('warning')
      expect(useLists().getListById(LIST_ID)).toBeUndefined()
    })

    it('mostra erro genérico com opção de tentar de novo', async () => {
      await seedCache(makeList({ id: LIST_ID, role: 'editor' }))
      services.getMembers.mockRejectedValueOnce(apiError(500, 'Server Error'))

      const { wrapper } = await mountMembers()
      expect(wrapper.get('[data-test="members-error"]').text()).toContain('Server Error')

      services.getMembers.mockResolvedValueOnce(editorMembers)
      await wrapper.get('[data-test="members-error"] button').trigger('click')
      await flushPromises()
      expect(wrapper.findAll('[data-test="member-row"]')).toHaveLength(2)
    })
  })

  describe('apelidos', () => {
    it('mostra o próprio apelido do estado global e usa o apelido ao confirmar remoção', async () => {
      services.me.mockResolvedValue({ uuid: ME, displayName: 'Pai' })
      await seedCache(makeList({ id: LIST_ID, role: 'owner', sharedWith: 2 }))
      services.getMembers.mockResolvedValue([
        { ...ownerMembers[0]!, displayName: 'Nome antigo' },
        { ...ownerMembers[1]!, displayName: 'Ana' },
      ])
      services.getActive.mockResolvedValue([])
      const { wrapper } = await mountMembers()

      expect(memberRow(wrapper, ME).text()).toContain('Pai')
      expect(memberRow(wrapper, ME).text()).not.toContain('Nome antigo')

      // Editar o apelido em Configurações reflete aqui sem recarregar.
      useCurrentUser().setCurrentUser({ uuid: ME, displayName: 'Papai' })
      await flushPromises()
      expect(memberRow(wrapper, ME).text()).toContain('Papai')

      await memberRow(wrapper, EDITOR).get('[data-test="remove-member"]').trigger('click')
      expect(wrapper.text()).toContain('Remover Ana desta lista?')
    })
  })
})
