<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

//Services
import { listService } from '@/api/services/lists'
import { invitationService } from '@/api/services/invitations'
import { getApiErrorMessage, getApiErrorStatus } from '@/api/client'

//Composables
import { useLists } from '@/composables/useLists'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useInvitations } from '@/composables/useInvitations'
import { useNotification } from '@/composables/useNotification'

//Components
import MemberRow from '@/components/members/MemberRow.vue'
import InvitationRow from '@/components/members/InvitationRow.vue'
import ConfirmDialog from '@/components/dialogs/ConfirmDialog.vue'

//Types
import type { Member } from '@/types/models/Member'
import type { ActiveInvitation } from '@/types/models/ActiveInvitation'
import type { ListRole } from '@/types/models/ListRole'
import { memberLabel } from '@/utils/memberIdentity'

const emit = defineEmits<{
  (e: 'share-list'): void
}>()

const route = useRoute()
const router = useRouter()
const { showNotification } = useNotification()
const { getListById, forgetList, leaveList, fetchLists, setListRole, setListMemberCount } =
  useLists()
const { currentUser, currentUserId, ensureCurrentUser } = useCurrentUser()
const { revision: invitationsRevision } = useInvitations()

const confirmDialog = ref<InstanceType<typeof ConfirmDialog> | null>(null)

const listId = computed(() => String(route.params.id))
const list = computed(() => getListById(listId.value))

const members = ref<Member[]>([])
const membersLoading = ref(true)
const membersError = ref<string | null>(null)
const removingId = ref<string | null>(null)

const invitations = ref<ActiveInvitation[]>([])
const invitationsLoading = ref(false)
const invitationsError = ref<string | null>(null)
const revokingToken = ref<string | null>(null)

const leaving = ref(false)

/**
 * O detalhe da lista não traz o papel. Derivamos comparando o dono (is_owner) com o usuário
 * atual e, enquanto isso não é possível, usamos o papel que veio do index (cache).
 * Isso só decide o que mostrar: a API valida cada ação e responde 403.
 */
const role = computed<ListRole | null>(() => {
  const owner = members.value.find((member) => member.isOwner)
  if (owner && currentUserId.value) {
    return owner.id === currentUserId.value ? 'owner' : 'editor'
  }
  return list.value?.role ?? null
})
const isOwner = computed(() => role.value === 'owner')
const isEditor = computed(() => role.value === 'editor')

/**
 * O próprio apelido vem do estado global (GET /api/user, PATCH /me): assim uma edição feita em
 * Configurações aparece aqui sem recarregar os membros.
 */
const sortedMembers = computed(() =>
  members.value
    .map((member) =>
      member.id === currentUserId.value && currentUser.value
        ? { ...member, displayName: currentUser.value.displayName }
        : member,
    )
    .sort((a, b) => Number(b.isOwner) - Number(a.isOwner)),
)

function handleAccessLost() {
  forgetList(listId.value)
  showNotification('Você não tem mais acesso a esta lista.', 'warning')
  router.replace({ name: 'lists-index' })
}

/** 409 traz a regra de negócio em `message`: mostramos como veio. */
function describeError(error: unknown, prefix: string): string {
  const message = getApiErrorMessage(error)
  return getApiErrorStatus(error) === 409 ? message : `${prefix}: ${message}`
}

async function loadMembers() {
  const requestedListId = listId.value
  membersLoading.value = true
  membersError.value = null
  try {
    const [fetched] = await Promise.all([
      listService.getMembers(requestedListId),
      ensureCurrentUser(),
    ])
    if (requestedListId !== listId.value) return

    members.value = fetched
    setListMemberCount(requestedListId, fetched.length)
    if (role.value) setListRole(requestedListId, role.value)
  } catch (error) {
    if (requestedListId !== listId.value) return
    const status = getApiErrorStatus(error)
    if (status === 403 || status === 404) {
      handleAccessLost()
      return
    }
    membersError.value = getApiErrorMessage(error)
  } finally {
    membersLoading.value = false
  }
}

async function loadInvitations() {
  if (!isOwner.value) {
    invitations.value = []
    return
  }

  const requestedListId = listId.value
  invitationsLoading.value = true
  invitationsError.value = null
  try {
    const fetched = await invitationService.getActive(requestedListId)
    if (requestedListId === listId.value) invitations.value = fetched
  } catch (error) {
    if (requestedListId !== listId.value) return
    if (getApiErrorStatus(error) === 404) {
      handleAccessLost()
      return
    }
    invitationsError.value = getApiErrorMessage(error)
  } finally {
    invitationsLoading.value = false
  }
}

async function confirmRemoveMember(member: Member) {
  const label = memberLabel(member)
  const confirmed = await confirmDialog.value?.ask({
    title: 'Remover membro',
    message:
      `Remover ${label} desta lista?` +
      (invitations.value.length > 0
        ? '\n\nOs convites ativos não serão revogados: a pessoa pode voltar pelo link.'
        : ''),
    confirmLabel: 'Remover',
  })
  if (!confirmed) return

  removingId.value = member.id
  try {
    await listService.removeMember(listId.value, member.id)
    members.value = members.value.filter((m) => m.id !== member.id)
    setListMemberCount(listId.value, members.value.length)
    showNotification(
      invitations.value.length > 0
        ? `${label} foi removido. Convites ativos ainda permitem voltar pelo link.`
        : `${label} foi removido da lista`,
      'success',
    )
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (status === 404) {
      showNotification('Esse membro já não faz parte da lista.', 'info')
      loadMembers()
    } else if (status === 403) {
      showNotification(describeError(error, 'Sem permissão para remover membros'), 'error')
      loadMembers()
    } else {
      showNotification(describeError(error, 'Erro ao remover membro'), 'error')
    }
  } finally {
    removingId.value = null
  }
}

async function copyInvitation(invitation: ActiveInvitation) {
  try {
    await navigator.clipboard.writeText(invitation.appUrl)
    showNotification('Link copiado', 'success')
  } catch (error) {
    console.error('Erro ao copiar', error)
    showNotification('Não foi possível copiar o link', 'error')
  }
}

async function confirmRevokeInvitation(invitation: ActiveInvitation) {
  const confirmed = await confirmDialog.value?.ask({
    title: 'Revogar convite',
    message: 'O link deixará de funcionar imediatamente. Quem já entrou continua na lista.',
    confirmLabel: 'Revogar',
  })
  if (!confirmed) return

  revokingToken.value = invitation.token
  try {
    await invitationService.revoke(listId.value, invitation.token)
    invitations.value = invitations.value.filter((i) => i.token !== invitation.token)
    showNotification('Convite revogado', 'success')
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (status === 404) {
      showNotification('Este convite já não estava ativo.', 'info')
      loadInvitations()
    } else if (status === 403) {
      showNotification(describeError(error, 'Sem permissão para revogar convites'), 'error')
      loadMembers()
    } else {
      showNotification(describeError(error, 'Erro ao revogar convite'), 'error')
    }
  } finally {
    revokingToken.value = null
  }
}

async function confirmLeave() {
  const title = list.value?.title
  const confirmed = await confirmDialog.value?.ask({
    title: 'Sair da lista',
    message:
      `Você deixará de ver ${title ? `"${title}"` : 'esta lista'}. ` +
      'Para voltar, vai precisar de um novo convite.',
    confirmLabel: 'Sair',
  })
  if (!confirmed) return

  leaving.value = true
  try {
    await leaveList(listId.value)
    showNotification('Você saiu da lista', 'success')
    await router.push({ name: 'lists-index' })
    // Invalida o cache: contagens e listas podem ter mudado.
    fetchLists().catch((error) => console.error('Erro ao recarregar listas', error))
  } catch (error) {
    if (getApiErrorStatus(error) === 403) {
      handleAccessLost()
      return
    }
    showNotification(describeError(error, 'Erro ao sair da lista'), 'error')
  } finally {
    leaving.value = false
  }
}

watch(
  listId,
  () => {
    members.value = []
    invitations.value = []
    loadMembers()
  },
  { immediate: true },
)

// Recarrega convites quando o usuário passa a ser reconhecido como dono
// ou quando um convite novo é criado pelo diálogo de compartilhar.
watch([isOwner, invitationsRevision, listId], loadInvitations, { immediate: true })
</script>

<template>
  <section class="members-page">
    <header class="page-header">
      <button
        type="button"
        class="icon-btn"
        aria-label="Voltar para a lista"
        @click="router.push({ name: 'list', params: { id: listId } })"
      >
        <i class="ri-arrow-left-line"></i>
      </button>
      <div class="page-title">
        <h1>Membros</h1>
        <p v-if="list" class="subtitle">{{ list.title }}</p>
      </div>
    </header>

    <!-- MEMBERS -->
    <section class="card block" aria-labelledby="members-title">
      <div class="block-header">
        <h2 id="members-title">Pessoas nesta lista</h2>
        <span v-if="!membersLoading && !membersError" class="count" data-test="member-count">
          {{ members.length }} {{ members.length === 1 ? 'membro' : 'membros' }}
        </span>
      </div>

      <p v-if="membersLoading" class="state" data-test="members-loading">Carregando membros...</p>
      <div v-else-if="membersError" class="state error" data-test="members-error">
        <p>Erro ao carregar membros: {{ membersError }}</p>
        <button type="button" class="btn ghost" @click="loadMembers">Tentar novamente</button>
      </div>
      <template v-else>
        <ul class="rows">
          <MemberRow
            v-for="member in sortedMembers"
            :key="member.id"
            :member="member"
            :is-current-user="member.id === currentUserId"
            :can-remove="isOwner && !member.isOwner"
            :removing="removingId === member.id"
            @remove="confirmRemoveMember(member)"
          />
        </ul>
        <p v-if="members.length <= 1" class="empty" data-test="members-empty">
          Só você nesta lista
        </p>
      </template>
    </section>

    <!-- INVITATIONS (owner only) -->
    <section
      v-if="isOwner"
      class="card block"
      aria-labelledby="invitations-title"
      data-test="invitations-section"
    >
      <div class="block-header">
        <h2 id="invitations-title">Convites ativos</h2>
        <button type="button" class="btn ghost" data-test="new-invitation" @click="emit('share-list')">
          <i class="ri-add-line"></i> Novo convite
        </button>
      </div>

      <p class="hint">
        <i class="ri-information-line"></i>
        Remover um membro não revoga os convites. Se houver um convite ativo, a pessoa pode voltar
        pelo link.
      </p>

      <p v-if="invitationsLoading && invitations.length === 0" class="state">
        Carregando convites...
      </p>
      <div v-else-if="invitationsError" class="state error" data-test="invitations-error">
        <p>Erro ao carregar convites: {{ invitationsError }}</p>
        <button type="button" class="btn ghost" @click="loadInvitations">Tentar novamente</button>
      </div>
      <p v-else-if="invitations.length === 0" class="empty" data-test="invitations-empty">
        Nenhum convite ativo
      </p>
      <ul v-else class="rows">
        <InvitationRow
          v-for="invitation in invitations"
          :key="invitation.token"
          :invitation="invitation"
          :revoking="revokingToken === invitation.token"
          @copy="copyInvitation(invitation)"
          @revoke="confirmRevokeInvitation(invitation)"
        />
      </ul>
    </section>

    <!-- LEAVE / OWNER HINT -->
    <button
      v-if="isEditor"
      type="button"
      class="btn danger btn-full"
      data-test="leave-list"
      :disabled="leaving"
      @click="confirmLeave"
    >
      <i class="ri-logout-box-r-line"></i>
      Sair da lista
    </button>
    <p v-else-if="isOwner" class="hint owner-hint" data-test="owner-hint">
      <i class="ri-vip-crown-line"></i>
      Você é o dono desta lista. Para deixar de compartilhar, exclua a lista.
    </p>

    <ConfirmDialog ref="confirmDialog" />
  </section>
</template>

<style scoped>
.members-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.page-header {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.page-title h1 {
  font-size: 1.25rem;
}

.subtitle {
  color: var(--color-muted);
  font-size: 0.875rem;
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.block-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
}

.block-header h2 {
  font-size: 1rem;
}

.count {
  color: var(--color-muted);
  font-size: 0.875rem;
}

.rows {
  list-style: none;
}

.state {
  color: var(--color-muted);
  font-size: 0.9rem;
}

.state.error {
  color: var(--color-danger);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-xs);
}

.hint {
  display: flex;
  gap: var(--space-xs);
  font-size: 0.8rem;
  color: var(--color-muted);
}

.owner-hint {
  justify-content: center;
  text-align: center;
}
</style>
