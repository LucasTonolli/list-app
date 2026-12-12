<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { NETWORK_ERROR_MESSAGE, getApiErrorMessage, isNetworkError } from '@/api/client'
import { DISPLAY_NAME_MAX, normalizeDisplayName } from '@/utils/displayName'

const props = defineProps<{
  /** null remove o apelido. Erros sobem para cá e aparecem junto ao campo. */
  onSave: (displayName: string | null) => Promise<void>
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const current = ref<string | null>(null)
const value = ref('')
const error = ref<string | null>(null)
const saving = ref<'save' | 'remove' | null>(null)

const normalized = computed(() => normalizeDisplayName(value.value))
const hasChanges = computed(() => normalized.value !== current.value)
const length = computed(() => value.value.trim().length)

function open(displayName: string | null) {
  current.value = normalizeDisplayName(displayName)
  value.value = current.value ?? ''
  error.value = null
  dialog.value?.showModal()
}

function close() {
  if (saving.value) return
  dialog.value?.close()
}

async function persist(next: string | null, action: 'save' | 'remove') {
  if (saving.value) return
  if (next && next.length > DISPLAY_NAME_MAX) {
    error.value = `Use no máximo ${DISPLAY_NAME_MAX} caracteres.`
    input.value?.focus()
    return
  }

  error.value = null
  saving.value = action
  try {
    await props.onSave(next)
    saving.value = null
    close()
  } catch (e) {
    saving.value = null
    error.value = isNetworkError(e) ? NETWORK_ERROR_MESSAGE : getApiErrorMessage(e)
    await nextTick()
    input.value?.focus()
  }
}

function submit() {
  if (!hasChanges.value) return
  persist(normalized.value, 'save')
}

function onCancel(event: Event) {
  if (saving.value) event.preventDefault()
}

defineExpose({ open, close })
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="edit-display-name-title"
    @cancel="onCancel"
    @close="error = null"
  >
    <form class="sheet" novalidate :aria-busy="saving !== null" @submit.prevent="submit">
      <header class="sheet-header">
        <h2 id="edit-display-name-title">Editar apelido</h2>
        <button
          type="button"
          class="icon-btn close-btn"
          aria-label="Fechar"
          :disabled="saving !== null"
          @click="close"
        >
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <div class="form-field">
        <label for="display-name" class="form-label">Apelido</label>
        <input
          id="display-name"
          ref="input"
          v-model="value"
          class="control"
          :class="{ invalid: error }"
          type="text"
          placeholder="Ex.: Maria"
          autocomplete="nickname"
          autocapitalize="words"
          enterkeyhint="done"
          :maxlength="DISPLAY_NAME_MAX"
          :aria-invalid="error ? 'true' : undefined"
          aria-describedby="display-name-hint display-name-error"
          :disabled="saving !== null"
          autofocus
          data-test="display-name-input"
          @input="error = null"
        />
        <p v-if="error" id="display-name-error" class="field-error" data-test="display-name-error">
          <i class="ri-error-warning-line" aria-hidden="true"></i>
          {{ error }}
        </p>
        <p id="display-name-hint" class="field-hint">
          <span>Seu apelido será exibido nas listas compartilhadas.</span>
          <span aria-hidden="true">{{ length }}/{{ DISPLAY_NAME_MAX }}</span>
        </p>
      </div>

      <div class="actions">
        <button
          type="submit"
          class="btn primary"
          :disabled="!hasChanges || saving !== null"
          data-test="display-name-save"
        >
          <i v-if="saving === 'save'" class="ri-loader-4-line spin" aria-hidden="true"></i>
          {{ saving === 'save' ? 'Salvando...' : 'Salvar alterações' }}
        </button>
        <button
          v-if="current"
          type="button"
          class="btn ghost"
          :disabled="saving !== null"
          data-test="display-name-remove"
          @click="persist(null, 'remove')"
        >
          <i v-if="saving === 'remove'" class="ri-loader-4-line spin" aria-hidden="true"></i>
          {{ saving === 'remove' ? 'Removendo...' : 'Remover apelido' }}
        </button>
      </div>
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

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.actions .btn {
  width: 100%;
  min-height: var(--control-height);
}
</style>
