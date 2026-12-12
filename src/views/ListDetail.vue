<!-- List Detail -->

<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router';
import { computed, onUnmounted, ref, watch } from 'vue';

//Composables
import { useLists } from '@/composables/useLists';
import { FAB_BUTTON_SIZE, useFabPosition } from '@/composables/useFabPosition';

//Components
import FloatingAddButton from '@/components/ui/FloatingAddButton.vue';
import SaveListItem from '@/components/dialogs/SaveListItem.vue';
import BulkAddItems from '@/components/dialogs/BulkAddItems.vue';
import ListItemRow from '@/components/lists/ListItemRow.vue';

//Types
import type { ListItem } from '@/types/models/ListItem';
import { useNotification } from '@/composables/useNotification';
import { getApiErrorMessage, getApiErrorStatus } from '@/api/client';

const { showNotification } = useNotification()
const { getListById, fetchListById, addItem, updateItem, forgetList } = useLists()
const route = useRoute()
const router = useRouter()

const listId = computed(() => String( route.params.id))
const list = computed(() => getListById(listId.value))
const items = computed(() => list.value?.items ?? [])

const dialog = ref<InstanceType<typeof SaveListItem> | null>(null)
const bulkDialog = ref<InstanceType<typeof BulkAddItems> | null>(null)
const showMenu = ref(false)

const { position: fabPosition } = useFabPosition()
const fabOptionsStyle = computed(() => ({
  right: `${window.innerWidth - fabPosition.value.x - FAB_BUTTON_SIZE}px`,
  bottom: `${window.innerHeight - fabPosition.value.y + 12}px`,
}))

let pollingInterval: number | undefined;

function openDialog(itemToEdit: ListItem|null): void {
  if(itemToEdit) {
    dialog.value!.openForEdit(itemToEdit)
  } else {
    dialog.value?.open()
  }
}

function openSingleDialog(): void {
  showMenu.value = false
  openDialog(null)
}

function openBulkDialog(): void {
  showMenu.value = false
  bulkDialog.value?.open()
}

async function handleSaveItem(payload: { name: string, description: string | null }): Promise<void> {
  const itemToEdit = dialog.value?.getItem()

  try{
    if (itemToEdit) {
      await updateItem(listId.value, itemToEdit.id, payload.name, payload.description)
      showNotification('Item atualizado com sucesso', 'success');
    } else {
      await addItem(listId.value, payload.name, payload.description)
      showNotification('Item adicionado com sucesso', 'success');
    }
  } catch (error) {
    showNotification(`Erro ao ${itemToEdit ? 'atualizar' : 'adicionar'} item: ${getApiErrorMessage(error)}`, 'error');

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
  () =>  loadData(),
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

    <div class="list-container">
      <ListItemRow
        v-for="item in items"
        :key="item.id"
        :item="item"
        @edit="openDialog(item)"
      />
    </div>

    <p v-if="items.length === 0" class="empty">
      Sem itens na lista
    </p>

    <!-- Speed-dial overlay -->
    <Transition name="fade">
      <div v-if="showMenu" class="fab-backdrop" @click="showMenu = false" />
    </Transition>

    <Transition name="slide-up">
      <div v-if="showMenu" class="fab-options" :style="fabOptionsStyle">
        <button class="fab-option" @click="openBulkDialog">
          <span class="fab-option-label">Vários itens</span>
          <div class="fab-option-btn"><i class="ri-list-check-3"></i></div>
        </button>
        <button class="fab-option" @click="openSingleDialog">
          <span class="fab-option-label">Um item</span>
          <div class="fab-option-btn"><i class="ri-file-add-line"></i></div>
        </button>
      </div>
    </Transition>

    <FloatingAddButton @click="showMenu = !showMenu" />

    <SaveListItem ref="dialog" :listId="listId" @save="handleSaveItem($event)"/>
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

.list-container {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.fab-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
}

.fab-options {
  position: fixed;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-sm);
  z-index: 95;
}

.fab-option {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.fab-option-label {
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 0.85rem;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 999px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
  white-space: nowrap;
}

.fab-option-btn {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--color-primary);
  color: white;
  font-size: 1.2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
  flex-shrink: 0;
}

/* Transitions */
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }

.slide-up-enter-active, .slide-up-leave-active { transition: opacity 0.2s, transform 0.2s; }
.slide-up-enter-from, .slide-up-leave-to { opacity: 0; transform: translateY(8px); }
</style>
