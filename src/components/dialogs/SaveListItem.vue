<script setup lang="ts">
import type { ListItem } from '@/types/models/ListItem';
import { computed, nextTick, reactive, ref } from 'vue'
import { getApiErrorMessage } from '@/api/client'

export interface SaveListItemPayload {
  name: string
  description: string | null
  /** Item em edição; null ao adicionar. */
  itemId: string | null
}

const props = defineProps<{
  /**
   * Recebido via `@save` no pai. É uma prop (e não emit) para o sheet aguardar a gravação:
   * fica em loading enquanto ela roda e, se falhar, continua aberto com o erro e os dados.
   */
  onSave: (payload: SaveListItemPayload) => Promise<void>
}>()

/** Altura máxima da descrição antes de rolar (≈ 5 linhas). */
const DESCRIPTION_MAX_HEIGHT = 140

const dialog = ref<HTMLDialogElement | null>(null)
const nameInput = ref<HTMLInputElement | null>(null)
const descriptionInput = ref<HTMLTextAreaElement | null>(null)

const item = ref<ListItem | null>(null)
const form = reactive({
  name: '',
  description: ''
})
const error = ref<string | null>(null)
const saving = ref(false)

const isEdit = computed(() => item.value !== null)

function resizeDescription() {
  const el = descriptionInput.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, DESCRIPTION_MAX_HEIGHT)}px`
  el.style.overflowY = el.scrollHeight > DESCRIPTION_MAX_HEIGHT ? 'auto' : 'hidden'
}

async function show() {
  error.value = null
  dialog.value?.showModal()
  await nextTick()
  resizeDescription()
  nameInput.value?.focus()
}

function open(): void {
  item.value = null
  form.name = ''
  form.description = ''
  show()
}

function openForEdit(itemToEdit: ListItem) {
  item.value = itemToEdit
  form.name = itemToEdit.name
  form.description = itemToEdit.description ?? ''
  show()
}

function close(): void {
  if (saving.value) return
  dialog.value?.close()
}

function reset() {
  item.value = null
  form.name = ''
  form.description = ''
  error.value = null
}

async function submit(): Promise<void> {
  if (saving.value) return

  const name = form.name.trim()
  if (!name) {
    error.value = 'Informe o nome do item.'
    nameInput.value?.focus()
    return
  }

  error.value = null
  saving.value = true
  try {
    await props.onSave({
      name,
      description: form.description.trim() || null,
      itemId: item.value?.id ?? null,
    })
    saving.value = false
    close()
  } catch (e) {
    saving.value = false
    error.value = getApiErrorMessage(e)
    await nextTick()
    nameInput.value?.focus()
  }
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
    aria-labelledby="save-item-title"
    @cancel="onCancel"
    @close="reset"
  >
    <form class="sheet" novalidate :aria-busy="saving" @submit.prevent="submit">
      <header class="sheet-header">
        <h2 id="save-item-title">{{ isEdit ? 'Editar item' : 'Adicionar item' }}</h2>
        <button type="button" class="icon-btn close-btn" aria-label="Fechar" :disabled="saving" @click="close">
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <div class="form-field">
        <label for="item-name" class="form-label">Nome do item</label>
        <input
          id="item-name"
          ref="nameInput"
          v-model="form.name"
          class="control"
          :class="{ invalid: error }"
          type="text"
          placeholder="Ex.: Arroz"
          autocomplete="off"
          enterkeyhint="next"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? 'item-name-error' : undefined"
          :disabled="saving"
          data-test="item-name-input"
          @input="error = null"
        />
        <p v-if="error" id="item-name-error" class="field-error" role="alert" data-test="item-error">
          <i class="ri-error-warning-line" aria-hidden="true"></i>
          {{ error }}
        </p>
      </div>

      <div class="form-field">
        <label for="item-description" class="form-label">Descrição (opcional)</label>
        <textarea
          id="item-description"
          ref="descriptionInput"
          v-model="form.description"
          class="control description"
          placeholder="Adicione informações sobre o item"
          rows="2"
          :disabled="saving"
          data-test="item-description-input"
          @input="resizeDescription"
        ></textarea>
      </div>

      <button type="submit" class="btn primary submit" :disabled="saving" data-test="save-item-submit">
        <i v-if="saving" class="ri-loader-4-line spin" aria-hidden="true"></i>
        <template v-if="saving">{{ isEdit ? 'Salvando...' : 'Adicionando...' }}</template>
        <template v-else>{{ isEdit ? 'Salvar alterações' : 'Adicionar item' }}</template>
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

.description {
  line-height: 1.5;
  overflow-y: hidden;
}

.submit {
  width: 100%;
  min-height: var(--control-height);
}
</style>
