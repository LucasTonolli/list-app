<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ListItem } from '@/types/models/ListItem'
import ActionMenu, { type ActionMenuItem } from '@/components/ui/ActionMenu.vue'
import { useNotification } from '@/composables/useNotification'
import { ITEM_CONFLICT_MESSAGE, LIST_BUSY_MESSAGE, useLists } from '@/composables/useLists'
import { getApiErrorMessage, getApiErrorStatus, isNetworkError, NETWORK_ERROR_MESSAGE } from '@/api/client'

const props = defineProps<{
  item: ListItem
  /** Bloqueia as ações enquanto uma operação em massa roda na lista. */
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', id: string): void
}>()

const { toggleItem, removeItem, discardItem, fetchListById } = useLists()
const { showNotification } = useNotification()

/** Descrições longas ficam recolhidas em 2 linhas, com botão para expandir. */
const LONG_DESCRIPTION = 80

const ITEM_ACTIONS: ActionMenuItem[] = [
  { key: 'edit', label: 'Editar item', icon: 'ri-pencil-line' },
  { key: 'remove', label: 'Excluir item', icon: 'ri-delete-bin-line', danger: true },
]

const expanded = ref(false)
const busy = ref(false)

const isLocked = computed(() => busy.value || props.disabled)
const hasLongDescription = computed(() => {
  const description = props.item.description ?? ''
  return description.length > LONG_DESCRIPTION || description.includes('\n')
})

function errorMessage(error: unknown, action: string): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE
  if (error instanceof Error && error.message === LIST_BUSY_MESSAGE) return LIST_BUSY_MESSAGE
  return `Erro ao ${action} item: ${getApiErrorMessage(error)}`
}

/** 409/404: o item mudou ou sumiu na API. Recarrega a lista (sem reenviar nada). */
async function reconcile(status: number | undefined): Promise<boolean> {
  const { listId, id } = props.item
  if (status === 409) {
    showNotification(ITEM_CONFLICT_MESSAGE, 'warning')
    await fetchListById(listId, { force: true }).catch(() => undefined)
    return true
  }
  if (status === 404) {
    discardItem(listId, id)
    showNotification('Este item já tinha sido removido da lista.', 'info')
    return true
  }
  return false
}

async function handleToggle(): Promise<void> {
  if (isLocked.value) return
  busy.value = true
  const wasChecked = props.item.checked
  try {
    await toggleItem(props.item.listId, props.item.id)
    showNotification(wasChecked ? 'Item marcado como pendente' : 'Item marcado como concluído', 'info')
  } catch (error) {
    if (!(await reconcile(getApiErrorStatus(error)))) {
      showNotification(errorMessage(error, 'atualizar'), 'error')
    }
  } finally {
    busy.value = false
  }
}

async function handleRemove(): Promise<void> {
  if (isLocked.value) return
  busy.value = true
  try {
    await removeItem(props.item.listId, props.item.id)
    showNotification('Item excluído', 'success')
  } catch (error) {
    if (!(await reconcile(getApiErrorStatus(error)))) {
      showNotification(errorMessage(error, 'excluir'), 'error')
    }
  } finally {
    busy.value = false
  }
}

function handleAction(key: string) {
  if (isLocked.value) return
  if (key === 'edit') emit('edit', props.item.id)
  else if (key === 'remove') handleRemove()
}
</script>

<template>
  <div class="item" :class="{ done: item.checked, locked: isLocked }" data-test="list-item">
    <button
      type="button"
      class="toggle"
      role="checkbox"
      :aria-checked="item.checked"
      :aria-label="item.name"
      :aria-disabled="isLocked ? 'true' : undefined"
      data-test="item-toggle"
      @click="handleToggle"
    >
      <i
        :class="item.checked ? 'ri-checkbox-circle-fill' : 'ri-checkbox-blank-circle-line'"
        aria-hidden="true"
      ></i>
    </button>

    <div class="content">
      <span class="name" data-test="item-name">{{ item.name }}</span>
      <p
        v-if="item.description"
        :id="`item-desc-${item.id}`"
        class="description"
        :class="{ clamped: hasLongDescription && !expanded }"
      >{{ item.description }}</p>
      <button
        v-if="hasLongDescription"
        type="button"
        class="expand"
        :aria-expanded="expanded"
        :aria-controls="`item-desc-${item.id}`"
        @click="expanded = !expanded"
      >
        {{ expanded ? 'Mostrar menos' : 'Mostrar mais' }}
      </button>
    </div>

    <ActionMenu
      :items="ITEM_ACTIONS.map((action) => ({ ...action, disabled: isLocked }))"
      :label="`Ações para ${item.name}`"
      @select="handleAction"
    />
  </div>
</template>

<style scoped>
.item {
  display: flex;
  align-items: flex-start;
  gap: var(--space-xs);
  padding: 4px 0 4px 4px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  transition: background-color 0.15s ease;
}

.toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  font-size: 1.5rem;
  color: var(--color-primary-dark);
}

.toggle:active {
  background: var(--color-surface);
}

.locked .toggle {
  cursor: progress;
}

.content {
  flex: 1;
  min-width: 0;
  /* Centraliza a 1ª linha do nome com o controle de 44px. */
  padding: 10px 0;
}

.name {
  display: block;
  font-size: 1rem;
  line-height: 1.4;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.description {
  margin-top: 2px;
  font-size: 0.875rem;
  line-height: 1.45;
  color: var(--color-muted);
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.description.clamped {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.expand {
  margin-top: 2px;
  padding: 4px 0;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--color-primary-dark);
}

/* Concluído: ícone preenchido + texto riscado + menos destaque (não depende só da cor). */
.done {
  /* Fundo mais claro que --color-surface: mantém o texto muted acima de 4.5:1. */
  background: color-mix(in srgb, var(--color-surface), #fff 50%);
}

.done .name {
  text-decoration: line-through;
  color: var(--color-muted);
}
</style>
