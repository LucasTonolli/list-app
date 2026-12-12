<script setup lang="ts">
import { computed, ref, type DeepReadonly } from 'vue'
import ActionMenu, { type ActionMenuItem } from '@/components/ui/ActionMenu.vue'
import ConfirmDialog from '@/components/dialogs/ConfirmDialog.vue'
import { LIST_BUSY_MESSAGE, useLists } from '@/composables/useLists'
import { useNotification } from '@/composables/useNotification'
import { getApiErrorStatus, isNetworkError, NETWORK_ERROR_MESSAGE } from '@/api/client'
import { pluralize } from '@/utils/pluralize'
import type { List } from '@/types/models/List'

/** Ações que valem para a lista inteira (menu ⋮ do cabeçalho). */
const props = defineProps<{
  list: DeepReadonly<List>
}>()

const { uncheckAllItems, deleteCompletedItems, isBulkPending, hasPendingItemOps } = useLists()
const { showNotification } = useNotification()

const confirmDialog = ref<InstanceType<typeof ConfirmDialog> | null>(null)

const completedCount = computed(() => props.list.items.filter((item) => item.checked).length)
const isProcessing = computed(() => isBulkPending(props.list.id))
const isBlocked = computed(() => isProcessing.value || hasPendingItemOps(props.list.id))

const bulkHint = computed(() => {
  if (isProcessing.value) return 'Processando...'
  if (completedCount.value === 0) return 'Nenhum item concluído'
  return pluralize(completedCount.value, 'item concluído', 'itens concluídos')
})

const actions = computed<ActionMenuItem[]>(() => {
  const disabled = completedCount.value === 0 || isBlocked.value
  return [
    {
      key: 'uncheck-all',
      label: 'Desmarcar itens concluídos',
      icon: 'ri-checkbox-indeterminate-line',
      hint: bulkHint.value,
      disabled,
    },
    {
      key: 'delete-completed',
      label: 'Excluir itens concluídos',
      icon: 'ri-delete-bin-line',
      hint: bulkHint.value,
      danger: true,
      disabled,
    },
  ]
})

function errorMessage(error: unknown, fallback: string): string {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE
  if (getApiErrorStatus(error) === 403) return 'Você não tem permissão para alterar esta lista.'
  if (error instanceof Error && error.message === LIST_BUSY_MESSAGE) return LIST_BUSY_MESSAGE
  return fallback
}

async function uncheckAll() {
  // A lista pode mudar (seletor) enquanto a requisição viaja: guarda o id da operação.
  const listId = props.list.id
  try {
    const unchecked = await uncheckAllItems(listId)
    if (unchecked === 0) {
      showNotification('Nenhum item precisava ser desmarcado', 'info')
    } else {
      showNotification(pluralize(unchecked, 'item desmarcado', 'itens desmarcados'), 'success')
    }
  } catch (error) {
    showNotification(errorMessage(error, 'Não foi possível desmarcar os itens. Tente novamente.'), 'error')
  }
}

async function deleteCompleted() {
  const listId = props.list.id
  const count = completedCount.value
  const subject = count > 0 ? `Os ${pluralize(count, 'item concluído', 'itens concluídos')}` : 'Os itens concluídos'

  const confirmed = await confirmDialog.value?.ask({
    title: 'Excluir itens concluídos?',
    message: `${count === 1 ? 'O item concluído será removido' : `${subject} serão removidos`} da lista. ` +
      'Os itens pendentes serão mantidos. Esta ação não pode ser desfeita.',
    confirmLabel: 'Excluir itens',
    cancelLabel: 'Cancelar',
    danger: true,
  })
  if (!confirmed) return

  try {
    const deleted = await deleteCompletedItems(listId)
    if (deleted === 0) {
      showNotification('Nenhum item concluído foi encontrado', 'info')
    } else {
      showNotification(pluralize(deleted, 'item excluído', 'itens excluídos'), 'success')
    }
  } catch (error) {
    showNotification(errorMessage(error, 'Não foi possível excluir os itens. Tente novamente.'), 'error')
  }
}

function handleSelect(key: string) {
  if (key === 'uncheck-all') uncheckAll()
  else if (key === 'delete-completed') deleteCompleted()
}
</script>

<template>
  <div class="list-actions" data-tour="list-actions">
    <span v-if="isProcessing" class="processing" role="status" data-test="bulk-processing">
      <i class="ri-loader-4-line spin" aria-hidden="true"></i>
      <span class="sr-only">Processando itens...</span>
    </span>
    <ActionMenu :items="actions" label="Ações da lista" @select="handleSelect" />
    <ConfirmDialog ref="confirmDialog" />
  </div>
</template>

<style scoped>
.list-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  margin-right: calc(var(--space-xs) * -1);
}

.processing {
  display: inline-flex;
  color: var(--color-primary);
  font-size: 1.1rem;
}
</style>
