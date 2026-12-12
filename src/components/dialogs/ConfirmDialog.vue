<script setup lang="ts">
import { ref } from 'vue'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

const dialog = ref<HTMLDialogElement | null>(null)
const options = ref<Required<ConfirmOptions>>({
  title: '',
  message: '',
  confirmLabel: 'Confirmar',
  cancelLabel: 'Cancelar',
  danger: true,
})

let resolver: ((confirmed: boolean) => void) | null = null

/** Abre o diálogo e resolve com true (confirmou) ou false (cancelou/fechou). */
function ask(opts: ConfirmOptions): Promise<boolean> {
  resolver?.(false)
  options.value = { confirmLabel: 'Confirmar', cancelLabel: 'Cancelar', danger: true, ...opts }
  dialog.value?.showModal()
  return new Promise((resolve) => {
    resolver = resolve
  })
}

function settle(confirmed: boolean) {
  const resolve = resolver
  resolver = null
  dialog.value?.close()
  resolve?.(confirmed)
}

defineExpose({ ask })
</script>

<template>
  <dialog ref="dialog" class="dialog" @close="settle(false)">
    <div class="sheet" role="alertdialog" aria-labelledby="confirm-title" aria-describedby="confirm-message">
      <header class="sheet-header">
        <h2 id="confirm-title">{{ options.title }}</h2>
        <button type="button" class="icon-btn" aria-label="Fechar" @click="settle(false)">
          <i class="ri-close-line"></i>
        </button>
      </header>

      <p id="confirm-message" class="message">{{ options.message }}</p>

      <footer class="sheet-actions">
        <button type="button" class="btn ghost" data-test="confirm-cancel" @click="settle(false)">
          {{ options.cancelLabel }}
        </button>
        <button
          type="button"
          class="btn"
          :class="options.danger ? 'danger' : 'primary'"
          data-test="confirm-accept"
          @click="settle(true)"
        >
          {{ options.confirmLabel }}
        </button>
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.message {
  color: var(--color-muted);
  white-space: pre-line;
}
</style>
