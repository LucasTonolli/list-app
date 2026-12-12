<!-- List Detail -->

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { computed, nextTick, onUnmounted, ref, watch } from 'vue';

//Composables
import { ITEM_CONFLICT_MESSAGE, useLists } from '@/composables/useLists';
import { FAB_BUTTON_SIZE, useFabPosition } from '@/composables/useFabPosition';

//Components
import FloatingAddButton from '@/components/ui/FloatingAddButton.vue';
import SaveListItem, { type SaveListItemPayload } from '@/components/dialogs/SaveListItem.vue';
import BulkAddItems from '@/components/dialogs/BulkAddItems.vue';
import ListItemRow from '@/components/lists/ListItemRow.vue';

//Types
import type { ListItem } from '@/types/models/ListItem';
import { useNotification } from '@/composables/useNotification';
import { getApiErrorMessage, getApiErrorStatus, isNetworkError, NETWORK_ERROR_MESSAGE } from '@/api/client';

const { showNotification } = useNotification()
const {
  getListById, fetchListById, addItem, updateItem, discardItem, forgetList, isBulkPending,
} = useLists()
const route = useRoute()
const router = useRouter()

const listId = computed(() => String( route.params.id))
const list = computed(() => getListById(listId.value))
const items = computed(() => list.value?.items ?? [])
const completedCount = computed(() => items.value.filter(item => item.checked).length)
const bulkPending = computed(() => isBulkPending(listId.value))

const dialog = ref<InstanceType<typeof SaveListItem> | null>(null)
const bulkDialog = ref<InstanceType<typeof BulkAddItems> | null>(null)
const fab = ref<InstanceType<typeof FloatingAddButton> | null>(null)
const fabMenu = ref<HTMLDivElement | null>(null)
const showMenu = ref(false)

const FAB_MENU_ID = 'fab-add-options'
const OPTIONS_GAP = 12
const EDGE_MARGIN = 16

const { position: fabPosition, viewport } = useFabPosition()

/**
 * As ações abrem para o lado com mais espaço: para baixo se o FAB está na metade de cima,
 * alinhadas à esquerda se ele está na metade esquerda. Assim nunca saem da tela.
 */
const fabMenuLayout = computed(() => {
  const { x, y } = fabPosition.value
  const { width, height } = viewport.value
  const alignLeft = x + FAB_BUTTON_SIZE / 2 < width / 2
  const openDown = y + FAB_BUTTON_SIZE / 2 < height / 2

  const style: Record<string, string> = alignLeft
    ? { left: `${x}px`, maxWidth: `${width - x - EDGE_MARGIN}px` }
    : { right: `${width - x - FAB_BUTTON_SIZE}px`, maxWidth: `${x + FAB_BUTTON_SIZE - EDGE_MARGIN}px` }

  if (openDown) style.top = `${y + FAB_BUTTON_SIZE + OPTIONS_GAP}px`
  else style.bottom = `${height - y + OPTIONS_GAP}px`

  return { style, alignLeft, openDown }
})

let pollingInterval: number | undefined;

async function openMenu() {
  showMenu.value = true
  await nextTick()
  fabMenu.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
}

function closeMenu(options: { restoreFocus?: boolean } = {}) {
  if (!showMenu.value) return
  showMenu.value = false
  if (options.restoreFocus) fab.value?.focus()
}

function toggleMenu() {
  if (showMenu.value) closeMenu()
  else openMenu()
}

function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeMenu({ restoreFocus: true })
  }
}

function openEditDialog(item: ListItem): void {
  dialog.value?.openForEdit(item)
}

function openSingleDialog(): void {
  closeMenu()
  dialog.value?.open()
}

function openBulkDialog(): void {
  closeMenu()
  bulkDialog.value?.open()
}

/**
 * Grava o item. Erros sobem para o sheet, que os mostra junto ao campo e continua aberto com
 * os dados digitados. Em conflito (409) a lista é recarregada para o próximo envio, que só
 * acontece quando o usuário confirmar de novo.
 */
async function handleSaveItem({ name, description, itemId }: SaveListItemPayload): Promise<void> {
  const id = listId.value

  if (itemId && !getListById(id)?.items.some(item => item.id === itemId)) {
    showNotification('Este item foi removido da lista por outro membro.', 'warning')
    return
  }

  try {
    if (itemId) {
      await updateItem(id, itemId, name, description)
      showNotification('Item atualizado', 'success')
    } else {
      await addItem(id, name, description)
      showNotification('Item adicionado', 'success')
    }
  } catch (error) {
    const status = getApiErrorStatus(error)
    if (itemId && status === 409) {
      await fetchListById(id, { force: true }).catch(() => undefined)
      throw new Error(ITEM_CONFLICT_MESSAGE)
    }
    if (itemId && status === 404) {
      discardItem(id, itemId)
      showNotification('Este item foi removido da lista por outro membro.', 'warning')
      return
    }
    if (isNetworkError(error)) throw new Error(NETWORK_ERROR_MESSAGE)
    throw new Error(`Erro ao ${itemId ? 'atualizar' : 'adicionar'} item: ${getApiErrorMessage(error)}`)
  }
}


async function loadData() {
  try {
    await fetchListById(listId.value);
    scheduleNextPoll();

  } catch (error: unknown) {
    const status = getApiErrorStatus(error)
    if(status === 404) {
      router.replace({ name: 'not-found' });
      return;
    } else if (status === 403) {
      // Ex.: o usuário foi removido da lista por outra pessoa.
      forgetList(listId.value)
      showNotification('Você não tem mais acesso a esta lista.', 'warning')
      router.replace({ name: 'lists-index' })
      return;
    } else{
      const message = getApiErrorMessage(error);
      showNotification('Erro ao buscar detalhes da lista:' + message, 'error');
    }
    console.error('Erro ao buscar detalhes da lista', error);
  }
}

function scheduleNextPoll() {
  // Limpa qualquer timer existente para evitar duplicatas
  if (pollingInterval) clearTimeout(pollingInterval);

  pollingInterval = setTimeout(() => {
    loadData();
  }, 10000);
}

watch(
  listId,
  () => {
    closeMenu()
    loadData()
  },
  { immediate: true }
)


onUnmounted(() => {
  if (pollingInterval) clearTimeout(pollingInterval);
});

</script>

<template>
  <section class="">
    <RouterLink
      v-if="list"
      :to="{ name: 'list-members', params: { id: listId } }"
      class="members-link"
      data-test="members-link"
    >
      <i class="ri-team-line"></i>
      <span>{{ list.sharedWith }} {{ list.sharedWith === 1 ? 'membro' : 'membros' }}</span>
      <span v-if="list.role === 'editor'" class="shared-badge">Compartilhada</span>
      <i class="ri-arrow-right-s-line chevron"></i>
    </RouterLink>

    <p v-if="items.length > 0" class="summary" data-test="items-summary">
      {{ completedCount }} de {{ items.length }} {{ items.length === 1 ? 'concluído' : 'concluídos' }}
    </p>

    <div class="list-container" :aria-busy="bulkPending">
      <ListItemRow
        v-for="item in items"
        :key="item.id"
        :item="item"
        :disabled="bulkPending"
        @edit="openEditDialog(item)"
      />
    </div>

    <p v-if="items.length === 0" class="empty">
      Sem itens na lista
    </p>

    <!-- Speed-dial overlay -->
    <Transition name="fade">
      <div v-if="showMenu" class="fab-backdrop" @click="closeMenu()" />
    </Transition>

    <Transition name="fab-options">
      <div
        v-if="showMenu"
        :id="FAB_MENU_ID"
        ref="fabMenu"
        class="fab-options"
        :class="{ 'align-left': fabMenuLayout.alignLeft, 'open-down': fabMenuLayout.openDown }"
        :style="fabMenuLayout.style"
        role="group"
        aria-label="Opções de adição"
        data-test="fab-options"
        @keydown="onMenuKeydown"
      >
        <!-- Ordem no DOM = ordem de foco; o CSS põe "Adicionar item" sempre mais perto do FAB. -->
        <button type="button" class="fab-option" :disabled="bulkPending" data-test="fab-add-one" @click="openSingleDialog">
          <span class="fab-option-label">Adicionar item</span>
          <span class="fab-option-btn" aria-hidden="true"><i class="ri-add-line"></i></span>
        </button>
        <button type="button" class="fab-option" :disabled="bulkPending" data-test="fab-add-many" @click="openBulkDialog">
          <span class="fab-option-label">Adicionar vários itens</span>
          <span class="fab-option-btn" aria-hidden="true"><i class="ri-list-check-3"></i></span>
        </button>
      </div>
    </Transition>

    <FloatingAddButton
      ref="fab"
      :expanded="showMenu"
      :controls="FAB_MENU_ID"
      @click="toggleMenu"
      @drag-start="closeMenu()"
    />

    <SaveListItem ref="dialog" @save="handleSaveItem"/>
    <BulkAddItems ref="bulkDialog" :listId="listId" />
  </section>
</template>

<style scoped>
.members-link {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-xs) var(--space-sm);
  margin-bottom: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-muted);
  font-size: 0.875rem;
}

.members-link .chevron {
  margin-left: auto;
}

.shared-badge {
  font-size: 0.75rem;
  font-weight: 500;
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-primary), #fff 85%);
  color: var(--color-primary-dark);
}

.summary {
  margin: 0 0 var(--space-xs);
  font-size: 0.8rem;
  color: var(--color-muted);
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.fab-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
}

.fab-options {
  position: fixed;
  display: flex;
  /* Abrindo para cima, o 1º botão (Adicionar item) fica embaixo, junto ao FAB. */
  flex-direction: column-reverse;
  align-items: flex-end;
  gap: var(--space-xs);
  z-index: 95;
}

.fab-options.open-down {
  flex-direction: column;
}

.fab-options.align-left {
  align-items: flex-start;
}

.fab-option {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  max-width: 100%;
  /* Alinha o centro do botão de 44px com o centro do FAB de 56px. */
  padding: 0 6px;
  text-align: right;
}

.align-left .fab-option {
  flex-direction: row-reverse;
  text-align: left;
}

.fab-option:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.fab-option-label {
  min-width: 0;
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 0.875rem;
  font-weight: 500;
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.fab-option-btn {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  color: var(--color-primary-dark);
  font-size: 1.25rem;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
}

.fab-option:active .fab-option-btn {
  background: var(--color-surface);
}

/* Transitions */
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.fab-options-enter-active, .fab-options-leave-active { transition: opacity 0.15s, transform 0.15s; }
.fab-options-enter-from, .fab-options-leave-to { opacity: 0; transform: translateY(6px); }
.open-down.fab-options-enter-from, .open-down.fab-options-leave-to { transform: translateY(-6px); }

@media (prefers-reduced-motion: reduce) {
  .fab-options-enter-active, .fab-options-leave-active { transition: opacity 0.15s; }
  .fab-options-enter-from, .fab-options-leave-to,
  .open-down.fab-options-enter-from, .open-down.fab-options-leave-to { transform: none; }
}
</style>
