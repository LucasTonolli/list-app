<script setup lang="ts">
import type { List } from '@/types/models/List';
import { computed, nextTick, ref, toRaw } from 'vue'
import { getApiErrorMessage } from '@/api/client'

export interface SaveListPayload {
  title: string
  listId: string | null
}

const props = defineProps<{
  /**
   * Recebido via `@save` no pai. Declarado como prop (e não emit) para o sheet poder aguardar
   * a gravação: fica em loading enquanto ela roda e, se falhar, continua aberto com o erro.
   */
  onSave: (payload: SaveListPayload) => Promise<void>
}>()

const list = ref<List | null>(null)
const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const title = ref('')
const error = ref<string | null>(null)
const saving = ref(false)

const isEdit = computed(() => list.value !== null)

function open() {
  error.value = null
  dialog.value?.showModal()
}

function close() {
  if (saving.value) return
  dialog.value?.close()
}

function reset() {
  title.value = ''
  list.value = null
  error.value = null
}

async function submit() {
  if (saving.value) return

  const trimmed = title.value.trim()
  if (!trimmed) {
    error.value = 'Informe o nome da lista.'
    input.value?.focus()
    return
  }

  error.value = null
  saving.value = true
  try {
    await props.onSave({ title: trimmed, listId: list.value?.id ?? null })
    saving.value = false
    close()
  } catch (e) {
    saving.value = false
    error.value = getApiErrorMessage(e)
    await nextTick()
    input.value?.focus()
  }
}

function openForEdit(listToEdit: List) {
  if (!listToEdit) return
  list.value = { ...toRaw(listToEdit) }
  title.value = list.value.title
  open()
}

// Esc durante a gravação não fecha o sheet (evita perder o resultado da requisição).
function onCancel(event: Event) {
  if (saving.value) event.preventDefault()
}


defineExpose({ open, openForEdit, close })
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="save-list-title"
    @cancel="onCancel"
    @close="reset"
  >
    <form class="sheet" novalidate :aria-busy="saving" @submit.prevent="submit">
      <header class="sheet-header">
        <h2 id="save-list-title">{{ isEdit ? 'Editar lista' : 'Criar nova lista' }}</h2>
        <button type="button" class="icon-btn close-btn" aria-label="Fechar" :disabled="saving" @click="close">
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <div class="form-field">
        <label for="list-title" class="label">Nome da lista</label>
        <input
          id="list-title"
          ref="input"
          v-model="title"
          class="control"
          :class="{ invalid: error }"
          type="text"
          placeholder="Ex.: Compras do mês"
          autocomplete="off"
          enterkeyhint="done"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? 'list-title-error' : undefined"
          :disabled="saving"
          autofocus
          data-test="list-title-input"
          @input="error = null"
        />
        <p v-if="error" id="list-title-error" class="field-error" data-test="list-title-error">
          <i class="ri-error-warning-line" aria-hidden="true"></i>
          {{ error }}
        </p>
      </div>

      <button type="submit" class="btn primary submit" :disabled="saving" data-test="save-list-submit">
        <i v-if="saving" class="ri-loader-4-line spin" aria-hidden="true"></i>
        <template v-if="saving">{{ isEdit ? 'Salvando...' : 'Criando...' }}</template>
        <template v-else>{{ isEdit ? 'Salvar' : 'Criar lista' }}</template>
      </button>
    </form>
  </dialog>
</template>

<style scoped>
.sheet-header {
  margin-bottom: var(--space-sm);
}

.close-btn {
  width: var(--control-height);
  height: var(--control-height);
  margin-right: calc(var(--space-xs) * -1);
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: var(--space-md);
}

.label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text);
}

.control {
  min-height: var(--control-height);
  border-radius: var(--radius-md);
  /* 16px evita o zoom automático do iOS ao focar o campo. */
  font-size: 1rem;
}

.control:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary), transparent 80%);
}

.control.invalid {
  border-color: #dc2626;
}

.control.invalid:focus {
  box-shadow: 0 0 0 3px color-mix(in srgb, #dc2626, transparent 80%);
}

.control:disabled {
  background: var(--color-surface);
}

.field-error {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.85rem;
  color: #dc2626;
}

.submit {
  width: 100%;
  min-height: var(--control-height);
}

.spin {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .spin { animation: none; }
}
</style>
