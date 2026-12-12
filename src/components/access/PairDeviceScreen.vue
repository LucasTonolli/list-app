<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import {
  NETWORK_ERROR_MESSAGE,
  getApiErrorMessage,
  getApiErrorStatus,
  isNetworkError,
} from '@/api/client'
import {
  PAIRING_CODE_LENGTH,
  formatPairingCode,
  hasExcludedPairingChars,
  isValidPairingCode,
  normalizePairingCode,
} from '@/utils/pairingCode'

const INVALID_CODE_MESSAGE =
  'O código informado não é válido. Gere um novo código no aparelho já conectado e tente novamente.'

const props = defineProps<{
  /** Recebe o código normalizado (8 caracteres, sem hífen). */
  onPair: (code: string) => Promise<void>
}>()

const emit = defineEmits<{
  (e: 'back'): void
}>()

const heading = ref<HTMLHeadingElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const code = ref('')
const error = ref<string | null>(null)
const submitting = ref(false)

const normalized = computed(() => normalizePairingCode(code.value))

/**
 * Formata como XXXX-XXXX enquanto digita ou cola, mantendo o cursor no mesmo caractere:
 * conta quantos caracteres válidos havia antes do cursor e reposiciona depois da formatação.
 */
function onInput(event: Event) {
  const el = event.target as HTMLInputElement
  const caret = el.selectionStart ?? el.value.length
  const charsBeforeCaret = normalizePairingCode(el.value.slice(0, caret)).length

  const formatted = formatPairingCode(el.value)
  code.value = formatted
  el.value = formatted
  error.value = null

  let position = charsBeforeCaret
  if (charsBeforeCaret > 4) position += 1
  el.setSelectionRange(position, position)
}

async function focusInputWithError(message: string) {
  error.value = message
  await nextTick()
  input.value?.focus()
}

async function submit() {
  if (submitting.value) return

  if (hasExcludedPairingChars(code.value)) {
    return focusInputWithError('Confira o código: ele não usa as letras O e I nem os números 0 e 1.')
  }
  if (!isValidPairingCode(code.value)) {
    return focusInputWithError(`Informe os ${PAIRING_CODE_LENGTH} caracteres do código.`)
  }

  error.value = null
  submitting.value = true
  try {
    await props.onPair(normalized.value)
  } catch (e) {
    const status = getApiErrorStatus(e)
    // Código errado, expirado ou já usado: a API responde 422 igual para todos; não distinguimos.
    if (status === 422) await focusInputWithError(INVALID_CODE_MESSAGE)
    else if (isNetworkError(e)) await focusInputWithError(NETWORK_ERROR_MESSAGE)
    else if (status === 429) {
      await focusInputWithError('Muitas tentativas. Aguarde um instante e tente novamente.')
    } else await focusInputWithError(getApiErrorMessage(e))
  } finally {
    submitting.value = false
  }
}

defineExpose({ focusHeading: () => heading.value?.focus() })
</script>

<template>
  <section class="access-screen pair" aria-labelledby="pair-title">
    <button
      type="button"
      class="icon-btn back-btn"
      aria-label="Voltar"
      :disabled="submitting"
      @click="emit('back')"
    >
      <i class="ri-arrow-left-line" aria-hidden="true"></i>
    </button>

    <span class="access-icon" aria-hidden="true">
      <i class="ri-smartphone-line"></i>
    </span>

    <h1 id="pair-title" ref="heading" tabindex="-1">Conectar aparelho</h1>
    <p class="lead">
      Abra o aplicativo em um aparelho que já possui suas listas e gere um código de pareamento.
    </p>

    <ol class="steps" aria-label="Como encontrar o código">
      <li>Abra o aplicativo no aparelho já conectado.</li>
      <li>Toque em <strong>Configurações</strong>, na barra inferior.</li>
      <li>Selecione <strong>Conectar outro aparelho</strong>.</li>
      <li>Gere um código e informe-o abaixo.</li>
    </ol>

    <form class="pair-form" novalidate :aria-busy="submitting" @submit.prevent="submit">
      <div class="form-field">
        <label for="pairing-code" class="form-label">Código de pareamento</label>
        <input
          id="pairing-code"
          ref="input"
          :value="code"
          class="control code-input"
          :class="{ invalid: error }"
          type="text"
          inputmode="text"
          placeholder="XXXX-XXXX"
          autocomplete="off"
          autocapitalize="characters"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="go"
          :aria-invalid="error ? 'true' : undefined"
          aria-describedby="pairing-code-hint pairing-code-error"
          :disabled="submitting"
          data-test="pairing-code-input"
          @input="onInput"
        />
        <p v-if="error" id="pairing-code-error" class="field-error" data-test="pairing-code-error">
          <i class="ri-error-warning-line" aria-hidden="true"></i>
          {{ error }}
        </p>
        <p id="pairing-code-hint" class="field-hint">
          8 caracteres. Letras maiúsculas ou minúsculas, com ou sem hífen.
        </p>
      </div>

      <div class="actions">
        <button type="submit" class="btn primary" :disabled="submitting" data-test="pairing-submit">
          <i v-if="submitting" class="ri-loader-4-line spin" aria-hidden="true"></i>
          {{ submitting ? 'Conectando...' : 'Conectar aparelho' }}
        </button>
        <button type="button" class="btn ghost" :disabled="submitting" @click="emit('back')">
          Voltar
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.pair {
  width: 100%;
  max-width: 420px;
  margin: 0 auto;
}

.back-btn {
  width: var(--control-height);
  height: var(--control-height);
  margin: calc(var(--space-xs) * -1) 0 var(--space-sm) calc(var(--space-xs) * -1);
}

.lead {
  color: var(--color-muted);
  margin-bottom: var(--space-md);
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--space-sm) var(--space-sm) var(--space-sm) calc(var(--space-sm) + 1.25rem);
  margin-bottom: var(--space-lg);
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 0.9rem;
}

.steps strong {
  font-weight: 600;
}

.code-input {
  font-family: ui-monospace, 'SF Mono', 'Cascadia Mono', 'Roboto Mono', Menlo, Consolas, monospace;
  font-size: 1.25rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.code-input::placeholder {
  letter-spacing: 0.12em;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.actions .btn {
  min-height: var(--control-height);
}
</style>
