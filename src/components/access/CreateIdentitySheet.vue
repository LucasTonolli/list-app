<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { NETWORK_ERROR_MESSAGE, getApiErrorMessage, isNetworkError } from '@/api/client'
import { DISPLAY_NAME_MAX, normalizeDisplayName } from '@/utils/displayName'

const props = defineProps<{
  /** Recebe o apelido já sem espaços nas pontas, ou undefined quando não informado. */
  onCreate: (displayName: string | undefined) => Promise<void>
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const displayName = ref('')
const error = ref<string | null>(null)
const saving = ref(false)

const length = computed(() => displayName.value.trim().length)

function open() {
  error.value = null
  dialog.value?.showModal()
}

function close() {
  if (saving.value) return
  dialog.value?.close()
}

function reset() {
  displayName.value = ''
  error.value = null
}

async function submit() {
  if (saving.value) return

  const trimmed = normalizeDisplayName(displayName.value)
  if (trimmed && trimmed.length > DISPLAY_NAME_MAX) {
    error.value = `Use no máximo ${DISPLAY_NAME_MAX} caracteres.`
    input.value?.focus()
    return
  }

  error.value = null
  saving.value = true
  try {
    await props.onCreate(trimmed ?? undefined)
    saving.value = false
    close()
  } catch (e) {
    saving.value = false
    error.value = isNetworkError(e) ? NETWORK_ERROR_MESSAGE : getApiErrorMessage(e)
    await nextTick()
    input.value?.focus()
  }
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
    aria-labelledby="create-identity-title"
    aria-describedby="create-identity-desc"
    @cancel="onCancel"
    @close="reset"
  >
    <form class="sheet" novalidate :aria-busy="saving" @submit.prevent="submit">
      <header class="sheet-header">
        <h2 id="create-identity-title">Como podemos chamar você?</h2>
        <button type="button" class="icon-btn close-btn" aria-label="Fechar" :disabled="saving" @click="close">
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <p id="create-identity-desc" class="description">
        Seu apelido ajuda outras pessoas a identificar você nas listas compartilhadas.
      </p>

      <div class="form-field">
        <label for="identity-display-name" class="form-label">Apelido (opcional)</label>
        <input
          id="identity-display-name"
          ref="input"
          v-model="displayName"
          class="control"
          :class="{ invalid: error }"
          type="text"
          placeholder="Ex.: Maria"
          autocomplete="nickname"
          autocapitalize="words"
          enterkeyhint="go"
          :maxlength="DISPLAY_NAME_MAX"
          :aria-invalid="error ? 'true' : undefined"
          aria-describedby="identity-display-name-hint identity-display-name-error"
          :disabled="saving"
          autofocus
          data-test="identity-display-name"
          @input="error = null"
        />
        <p v-if="error" id="identity-display-name-error" class="field-error" data-test="identity-error">
          <i class="ri-error-warning-line" aria-hidden="true"></i>
          {{ error }}
        </p>
        <p id="identity-display-name-hint" class="field-hint">
          <span>Você pode alterar seu apelido a qualquer momento.</span>
          <span aria-hidden="true">{{ length }}/{{ DISPLAY_NAME_MAX }}</span>
        </p>
      </div>

      <button type="submit" class="btn primary submit" :disabled="saving" data-test="identity-submit">
        <i v-if="saving" class="ri-loader-4-line spin" aria-hidden="true"></i>
        {{ saving ? 'Preparando...' : 'Começar a usar' }}
      </button>
    </form>
  </dialog>
</template>

<style scoped>
.sheet-header {
  margin-bottom: var(--space-xs);
}

.close-btn {
  width: var(--control-height);
  height: var(--control-height);
  margin-right: calc(var(--space-xs) * -1);
}

.description {
  color: var(--color-muted);
  font-size: 0.9rem;
  margin-bottom: var(--space-md);
}

.submit {
  width: 100%;
  min-height: var(--control-height);
}
</style>
