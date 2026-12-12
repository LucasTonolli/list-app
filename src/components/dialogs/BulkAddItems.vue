<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { LIST_BUSY_MESSAGE, useLists } from '@/composables/useLists'
import { useNotification } from '@/composables/useNotification'
import { getApiErrorMessage, isNetworkError, NETWORK_ERROR_MESSAGE } from '@/api/client'
import { parseItemNames } from '@/utils/parseItemNames'
import { pluralize } from '@/utils/pluralize'

const props = defineProps<{ listId: string }>()

const { bulkAddItems } = useLists()
const { showNotification } = useNotification()

const SEPARATOR = /[,\n\r]/

const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const tagBox = ref<HTMLDivElement | null>(null)
const inputValue = ref('')
const tags = ref<string[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

/** Itens que serão enviados: os chips mais o texto válido que ainda está no campo. */
const pendingNames = computed(() => parseItemNames(inputValue.value))
const totalCount = computed(() => tags.value.length + pendingNames.value.length)
const submitLabel = computed(() =>
  totalCount.value === 0 ? 'Adicionar itens' : `Adicionar ${pluralize(totalCount.value, 'item', 'itens')}`,
)

function open(): void {
  tags.value = []
  inputValue.value = ''
  error.value = null
  dialog.value?.showModal()
  nextTick(() => input.value?.focus())
}

function close(): void {
  if (loading.value) return
  dialog.value?.close()
}

function reset(): void {
  tags.value = []
  inputValue.value = ''
  error.value = null
}

async function scrollToInput() {
  await nextTick()
  if (tagBox.value) tagBox.value.scrollTop = tagBox.value.scrollHeight
}

/** Converte o texto do campo em chips (aceita vários nomes separados). */
function commitInput(): void {
  const names = parseItemNames(inputValue.value)
  if (names.length > 0) {
    tags.value.push(...names)
    error.value = null
    scrollToInput()
  }
  inputValue.value = ''
}

function addFromButton(): void {
  commitInput()
  input.value?.focus()
}

function removeTag(index: number): void {
  tags.value.splice(index, 1)
  input.value?.focus()
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Enter') {
    e.preventDefault()
    commitInput()
  } else if (e.key === 'Backspace' && inputValue.value === '' && tags.value.length > 0) {
    tags.value.pop()
  }
}

/** Vírgula digitada fecha o chip; o que vem depois do último separador continua no campo. */
function handleInput(): void {
  const value = inputValue.value
  if (!SEPARATOR.test(value)) return
  const lastSeparator = Math.max(value.lastIndexOf(','), value.lastIndexOf('\n'), value.lastIndexOf('\r'))
  const complete = parseItemNames(value.slice(0, lastSeparator))
  if (complete.length > 0) {
    tags.value.push(...complete)
    error.value = null
    scrollToInput()
  }
  inputValue.value = value.slice(lastSeparator + 1).trimStart()
}

/** Colar uma lista (vírgulas ou uma linha por item) cria todos os chips de uma vez. */
function handlePaste(e: ClipboardEvent): void {
  const pasted = e.clipboardData?.getData('text') ?? ''
  if (!SEPARATOR.test(pasted)) return // Um nome só: colagem normal no campo.
  e.preventDefault()
  inputValue.value = `${inputValue.value}${pasted}`
  commitInput()
}

function describeError(e: unknown): string {
  if (isNetworkError(e)) return NETWORK_ERROR_MESSAGE
  if (e instanceof Error && e.message === LIST_BUSY_MESSAGE) return LIST_BUSY_MESSAGE
  return `Não foi possível adicionar os itens: ${getApiErrorMessage(e)}`
}

async function submit(): Promise<void> {
  if (loading.value) return
  // O último nome digitado (ainda sem Enter/vírgula) também entra.
  commitInput()
  if (tags.value.length === 0) {
    error.value = 'Adicione pelo menos um item.'
    input.value?.focus()
    return
  }

  error.value = null
  loading.value = true
  try {
    const count = tags.value.length
    await bulkAddItems(props.listId, tags.value.map(name => ({ name })))
    showNotification(`${pluralize(count, 'item adicionado', 'itens adicionados')}`, 'success')
    loading.value = false
    close()
  } catch (e) {
    // Os chips ficam: nada foi confirmado pela API, o usuário pode tentar de novo.
    loading.value = false
    error.value = describeError(e)
    await nextTick()
    input.value?.focus()
  }
}

// Esc durante o envio não fecha o sheet (evita perder o resultado da requisição).
function onCancel(event: Event) {
  if (loading.value) event.preventDefault()
}

defineExpose({ open, close })
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="bulk-title"
    aria-describedby="bulk-description"
    @cancel="onCancel"
    @close="reset"
  >
    <form class="sheet" novalidate :aria-busy="loading" @submit.prevent="submit">
      <header class="sheet-header">
        <div>
          <h2 id="bulk-title">Adicionar vários itens</h2>
          <p id="bulk-description" class="subtitle">Adicione vários itens à lista de uma só vez</p>
        </div>
        <button type="button" class="icon-btn close-btn" aria-label="Fechar" :disabled="loading" @click="close">
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <div class="form-field">
        <label for="bulk-input" class="form-label">Itens</label>

        <div class="field-row">
          <div
            ref="tagBox"
            class="tag-input"
            :class="{ invalid: error, disabled: loading }"
            data-test="tag-box"
            @click="input?.focus()"
          >
            <ul v-if="tags.length > 0" class="tags" aria-label="Itens a adicionar">
              <li v-for="(tag, i) in tags" :key="`${i}-${tag}`" class="tag" data-test="tag">
                <span class="tag-text">{{ tag }}</span>
                <button
                  type="button"
                  class="tag-remove"
                  :aria-label="`Remover ${tag}`"
                  :disabled="loading"
                  data-test="tag-remove"
                  @click.stop="removeTag(i)"
                >
                  <i class="ri-close-line" aria-hidden="true"></i>
                </button>
              </li>
            </ul>

            <input
              id="bulk-input"
              ref="input"
              v-model="inputValue"
              class="tag-text-input"
              type="text"
              placeholder="Digite um item..."
              autocomplete="off"
              enterkeyhint="enter"
              aria-describedby="bulk-hint"
              :aria-invalid="error ? 'true' : undefined"
              :disabled="loading"
              data-test="bulk-input"
              @keydown="handleKeydown"
              @input="handleInput"
              @paste="handlePaste"
              @blur="commitInput"
            />
          </div>

          <button
            type="button"
            class="add-btn"
            aria-label="Incluir item digitado"
            :disabled="loading || pendingNames.length === 0"
            data-test="bulk-add-chip"
            @pointerdown.prevent
            @click="addFromButton"
          >
            <i class="ri-add-line" aria-hidden="true"></i>
          </button>
        </div>

        <p id="bulk-hint" class="field-hint">Separe os itens por vírgulas, pressione Enter ou cole uma lista com um item por linha</p>
        <p v-if="error" class="field-error" role="alert" data-test="bulk-error">
          <i class="ri-error-warning-line" aria-hidden="true"></i>
          {{ error }}
        </p>
        <p class="sr-only" aria-live="polite">{{ pluralize(tags.length, 'item na lista', 'itens na lista') }}</p>
      </div>

      <button
        type="submit"
        class="btn primary submit"
        :disabled="loading || totalCount === 0"
        data-test="bulk-submit"
      >
        <i v-if="loading" class="ri-loader-4-line spin" aria-hidden="true"></i>
        {{ loading ? 'Adicionando...' : submitLabel }}
      </button>
    </form>
  </dialog>
</template>

<style scoped>
.sheet-header {
  align-items: flex-start;
  margin-bottom: var(--space-sm);
}

.subtitle {
  font-size: 0.875rem;
  color: var(--color-muted);
}

.close-btn {
  flex-shrink: 0;
  width: var(--control-height);
  height: var(--control-height);
  margin-right: calc(var(--space-xs) * -1);
}

.field-row {
  display: flex;
  align-items: flex-end;
  gap: var(--space-xs);
}

.tag-input {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-content: flex-start;
  gap: 6px;
  min-height: var(--control-height);
  /* Cresce com os chips até um limite; depois rola por dentro, sem empurrar o botão principal. */
  max-height: min(40dvh, 220px);
  overflow-y: auto;
  padding: 5px 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  cursor: text;
}

.tag-input:focus-within {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary), transparent 80%);
}

.tag-input.invalid {
  border-color: #dc2626;
}

.tag-input.disabled {
  background: var(--color-surface);
}

.tags {
  display: contents;
  list-style: none;
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  min-height: 32px;
  padding: 0 2px 0 12px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-primary), #fff 88%);
  color: var(--color-primary-dark);
  font-size: 0.9rem;
  line-height: 1.3;
}

.tag-text {
  overflow-wrap: anywhere;
}

.tag-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--color-primary-dark);
  font-size: 1rem;
}

.tag-remove:hover,
.tag-remove:active {
  background: color-mix(in srgb, var(--color-primary), #fff 75%);
}

.tag-text-input {
  flex: 1;
  min-width: 120px;
  min-height: 32px;
  border: none;
  outline: none;
  background: transparent;
  /* 16px evita o zoom automático do iOS ao focar o campo. */
  font-size: 1rem;
  color: var(--color-text);
  padding: 0 4px;
}

.tag-text-input::placeholder {
  color: var(--color-muted);
}

.add-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: var(--control-height);
  height: var(--control-height);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  background: var(--color-bg);
  color: var(--color-primary-dark);
  font-size: 1.3rem;
}

.add-btn:active {
  background: var(--color-surface);
}

.add-btn:disabled {
  color: var(--color-muted);
  opacity: 0.6;
  cursor: default;
}

.submit {
  width: 100%;
  min-height: var(--control-height);
}
</style>
