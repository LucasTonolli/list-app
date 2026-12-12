<script setup lang="ts">
import { computed, onMounted, watch, type DeepReadonly } from 'vue';
import type { List } from './types/models/List';
import { useRoute, useRouter } from 'vue-router';


//Components
import MainFooter from './components/layout/MainFooter.vue';
import MainHeader from './components/layout/MainHeader.vue';
import ListSelector from './components/dialogs/ListSelector.vue';
import SaveList from './components/dialogs/SaveList.vue';
import SimpleToast from './components/ui/SimpleToast.vue';
import LoadingOverlay from './components/ui/LoadingOverlay.vue';
import ShareList from './components/dialogs/ShareList.vue';
import CopyInvitation from './components/dialogs/CopyInvitation.vue';
import AccessFlow from './components/access/AccessFlow.vue';

//Composables
import { useLists } from './composables/useLists';
import { useAuth } from './composables/useAuth';
import { useNotification } from './composables/useNotification';
import { useAppDialogs } from './composables/useAppDialogs';
import { useKeyboardInset } from './composables/useKeyboardInset';

import { useInvitations } from './composables/useInvitations';
import { getApiErrorMessage } from './api/client.ts';
import type { SessionStatus } from './composables/useAuth';


const route = useRoute()
const router = useRouter()

//Composables init
const { showNotification } = useNotification()
useKeyboardInset()
const { status: sessionStatus, initSession, createIdentity, pairDevice } = useAuth()
const { lists, getListById, createList,updateList, removeList, fetchLists, isLoading: listsLoading} = useLists()
const dialogs = useAppDialogs();
const { createInvitation } = useInvitations()
const {
  listSelect,
  saveListDialog,
  shareListDialog,
  invitationDialog,
} = dialogs;
//Computed State
const isAppBusy = computed(() => listsLoading.value);
const listId = computed(() => String(route.params.id))
const currentList = computed(() => getListById(listId.value))

function handleSelectList(list: DeepReadonly<List>): void {
  router.push({ name: 'list', params: { id: list.id } })
  dialogs.closeListSelect();
}

// Erros sobem para o SaveList, que os mostra junto ao campo e mantém o sheet aberto.
async function handleSaveList({ title, listId }: { title: string; listId: string | null }): Promise<void> {
  if (listId) {
    await updateList(listId, title)
    showNotification('Lista atualizada com sucesso', 'success')
  } else {
    const newList = await createList(title)
    router.push({ name: 'list', params: { id: newList.id } })
    showNotification('Lista criada com sucesso', 'success')
  }
}

async function handleRemoveList(id: string): Promise<void> {
 try {
    await removeList(id)
    if (id == listId.value) router.push({ name: 'lists-index' })
    dialogs.closeListSelect()
    showNotification('Lista removida com sucesso', 'success')
  } catch (error) {
    showNotification('Erro ao remover lista: ' + getApiErrorMessage(error), 'error')
  }
}

function handleEdit(id: string): void {
  const listToEdit = getListById(id)

  if(!listToEdit) return

  dialogs.closeListSelect();

  dialogs.openSaveListForEdit(listToEdit)
}

async function handleShareList({ quantity, expiresInMinutes }: { quantity: number; expiresInMinutes: number }) {
  try {
    const response = await createInvitation(listId.value, quantity, expiresInMinutes)
    const url = response.appUrl
    const expirationTime = new Date(response.expires_at)
    dialogs.closeShareList()
    showNotification('Convite criado com sucesso', 'success')
    dialogs.openInvitation(url, expirationTime)
  } catch (error) {
    console.error('Erro ao criar convite', error)
    const message = getApiErrorMessage(error)
    showNotification('Falha ao criar convite: ' + message, 'error')
    return
  }

}


/**
 * Depois de criar ou conectar a identidade, vai para o início. Exceção: quem chegou por um
 * link de convite continua no convite, que era o motivo de abrir o app.
 */
function enterApp(status: SessionStatus) {
  if (status !== 'authenticated') return
  if (route.name !== 'invitation') router.replace({ name: 'lists-index' })
}

async function handleCreateIdentity(displayName: string | undefined): Promise<void> {
  const status = await createIdentity(displayName)
  enterApp(status)
  if (status === 'authenticated') {
    showNotification(displayName ? `Boas-vindas, ${displayName}!` : 'Tudo pronto para começar', 'success')
  }
}

async function handlePairDevice(code: string): Promise<void> {
  const status = await pairDevice(code)
  enterApp(status)
  if (status === 'authenticated') showNotification('Aparelho conectado com sucesso', 'success')
}

// As listas só são buscadas com a sessão validada: nenhuma requisição autenticada antes disso.
watch(
  sessionStatus,
  (status) => {
    if (status !== 'authenticated') return
    fetchLists().catch((error) => {
      showNotification('Erro ao carregar listas: ' + getApiErrorMessage(error), 'error')
    })
  },
)

onMounted(() => {
  initSession()
})
</script>

<template>
  <!-- SESSÃO: validando o token salvo (evita piscar boas-vindas ou listas antes da hora) -->
  <div v-if="sessionStatus === 'checking'" class="session-screen" role="status" data-test="session-checking">
    <i class="ri-loader-4-line spin session-spinner" aria-hidden="true"></i>
    <p>Carregando suas listas...</p>
  </div>

  <!-- SESSÃO: não deu para validar (rede/servidor). O token é mantido. -->
  <div v-else-if="sessionStatus === 'unavailable'" class="session-screen" data-test="session-unavailable">
    <span class="access-icon" aria-hidden="true"><i class="ri-wifi-off-line"></i></span>
    <h1>Não foi possível conectar</h1>
    <p>Verifique sua internet e tente novamente. Suas listas continuam vinculadas a este aparelho.</p>
    <button type="button" class="btn primary retry" data-test="session-retry" @click="initSession">
      <i class="ri-refresh-line" aria-hidden="true"></i>
      Tentar novamente
    </button>
  </div>

  <!-- ACESSO INICIAL: sem identidade neste aparelho -->
  <main v-else-if="sessionStatus === 'anonymous'" class="container access-container">
    <AccessFlow :on-create="handleCreateIdentity" :on-pair="handlePairDevice" />
  </main>

  <template v-else>
    <MainHeader
      :current-list="currentList"
      @select-list="dialogs.openListSelect"
     />

    <main class="container">
      <LoadingOverlay v-if="isAppBusy" message="Sincronizando dados..."/>
      <RouterView @create-list="dialogs.openSaveList" @share-list="dialogs.openShareList" />
    </main>

    <MainFooter
      @share-list="dialogs.openShareList"
      @create-list="dialogs.openSaveList"
    />

    <ListSelector
      ref="listSelect"
      :lists="lists"
      :current-list-id="currentList?.id"
      @select="handleSelectList"
      @remove="handleRemoveList($event)"
      @edit="handleEdit($event)"
    />
    <SaveList ref="saveListDialog" @save="handleSaveList" />
    <ShareList ref="shareListDialog" @share-list="handleShareList($event)"/>
    <CopyInvitation ref="invitationDialog" />
  </template>

  <SimpleToast />
</template>

<style scoped>
.session-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  min-height: 100dvh;
  padding: var(--space-lg) var(--space-md);
  text-align: center;
  color: var(--color-muted);
}

.session-screen h1 {
  font-size: 1.25rem;
  color: var(--color-text);
}

.session-screen p {
  max-width: 34ch;
}

.session-spinner {
  font-size: 2rem;
  color: var(--color-primary);
}

.retry {
  margin-top: var(--space-md);
  min-height: var(--control-height);
  padding-inline: var(--space-lg);
}

/* Sem navegação inferior no acesso inicial: não reserva o espaço dela. */
.access-container {
  padding-bottom: calc(var(--space-md) + env(safe-area-inset-bottom));
}
</style>
