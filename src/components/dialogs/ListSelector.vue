
<script setup lang="ts">
import type { List } from '@/types/models/List';
import { nextTick, ref, type DeepReadonly } from 'vue'
import ActionMenu, { type ActionMenuItem } from '@/components/ui/ActionMenu.vue'


defineProps<{
  lists: DeepReadonly<List[]>
  currentListId: string|undefined
}>()
const emit = defineEmits<{
  (e: 'select', list: DeepReadonly<List>): void
  (e: 'remove', id: string): void
  (e: 'edit', id: string): void
}>()

const LIST_ACTIONS: ActionMenuItem[] = [
  { key: 'edit', label: 'Editar lista', icon: 'ri-pencil-line' },
  { key: 'remove', label: 'Excluir lista', icon: 'ri-delete-bin-line', danger: true },
]

const dialog = ref<HTMLDialogElement | null>(null)
const listToRemove = ref<DeepReadonly<List> | null>(null)
const cancelRemoveButton = ref<HTMLButtonElement | null>(null)

function open(): void {
  dialog.value?.showModal()
}

function close(): void {
  dialog.value?.close()
}

async function handleAction(key: string, list: DeepReadonly<List>) {
  if (key === 'edit') {
    emit('edit', list.id)
  } else if (key === 'remove') {
    listToRemove.value = list
    await nextTick()
    cancelRemoveButton.value?.focus()
  }
}

function confirmRemove() {
  if (!listToRemove.value) return
  emit('remove', listToRemove.value.id)
  listToRemove.value = null
}


defineExpose({ open, close })
</script>


<template>
  <dialog ref="dialog" class="dialog" aria-labelledby="list-selector-title">
    <div class="sheet selector-sheet">
      <header class="sheet-header">
        <h2 id="list-selector-title">Selecionar lista</h2>
        <button type="button" class="icon-btn close-btn" aria-label="Fechar" @click="close">
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <RouterLink to="/" class="global-link" data-test="all-lists-link" @click="close">
        <i class="ri-list-check" aria-hidden="true"></i>
        <span>Todas as listas</span>
        <i class="ri-arrow-right-s-line chevron" aria-hidden="true"></i>
      </RouterLink>

      <hr />

      <p v-if="lists.length === 0" class="empty">
        Nenhuma lista criada
      </p>
      <ul v-else class="list">
        <li
          v-for="list in lists"
          :key="list.id"
          class="list-item-container"
          :class="{ active: list.id === currentListId }"
          data-test="selector-row"
        >
          <button
            type="button"
            class="list-item"
            :aria-current="list.id === currentListId ? 'true' : undefined"
            data-test="selector-select"
            @click="emit('select', list)"
          >
            <span class="title">{{ list.title }}</span>
            <i
              v-if="list.id === currentListId"
              class="ri-check-line"
              aria-hidden="true"
            ></i>
          </button>
          <ActionMenu
            :items="LIST_ACTIONS"
            :label="`Ações para ${list.title}`"
            @select="handleAction($event, list)"
          />
        </li>
      </ul>

      <div
        v-if="listToRemove"
        class="confirm"
        role="alertdialog"
        aria-labelledby="confirm-remove-text"
        data-test="confirm-remove"
      >
        <p id="confirm-remove-text">
          Excluir <strong>{{ listToRemove.title }}</strong>?
        </p>
        <div class="confirm-actions">
          <button ref="cancelRemoveButton" type="button" class="btn ghost" @click="listToRemove = null">
            Cancelar
          </button>
          <button type="button" class="btn danger" data-test="confirm-remove-accept" @click="confirmRemove">
            Excluir
          </button>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
/* A lista rola por dentro; cabeçalho, link e confirmação ficam sempre visíveis. */
.selector-sheet {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.close-btn {
  width: 44px;
  height: 44px;
  margin-right: calc(var(--space-xs) * -1);
}

.global-link {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  min-height: 44px;
  padding: 0 var(--space-sm);
  border-radius: var(--radius-sm);
  font-weight: 500;
  color: var(--color-text);
}

.global-link i {
  font-size: 1.2rem;
  color: var(--color-muted);
}

.global-link .chevron {
  margin-left: auto;
}

.global-link:hover {
  background: var(--color-surface);
}

hr {
  border: none;
  border-top: 1px solid var(--color-border);
  margin: var(--space-xs) 0;
}

.list {
  flex: 1;
  min-height: 0;
  list-style: none;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.list-item-container {
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: var(--radius-sm);
}

.list-item-container.active {
  background: color-mix(in srgb, var(--color-primary), #fff 90%);
}

.list-item {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  padding: 0 var(--space-sm);
  border-radius: var(--radius-sm);
  text-align: left;
  color: var(--color-text);
}

.list-item:hover {
  background: var(--color-surface);
}

.list-item-container.active .list-item {
  color: var(--color-primary-dark);
  font-weight: 600;
}

.list-item-container.active .list-item:hover {
  background: transparent;
}

.title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.confirm {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-sm);
  margin-top: var(--space-sm);
  padding: var(--space-sm);
  background-color: var(--color-surface);
  border-radius: var(--radius-md);
}

.confirm p {
  min-width: 0;
  overflow-wrap: anywhere;
}

.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}

</style>
