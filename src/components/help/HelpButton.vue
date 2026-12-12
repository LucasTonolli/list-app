<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useTour } from '@/composables/useTour'
import type { TourDefinition } from '@/tours/types'

const props = withDefaults(
  defineProps<{
    /** Tour desta tela; as etapas são montadas no momento do clique. */
    tour: TourDefinition
    label?: string
  }>(),
  { label: 'Ajuda sobre esta tela' },
)

const route = useRoute()
const { isLoading, startTour, stopTour } = useTour()
const button = ref<HTMLButtonElement | null>(null)

function start() {
  startTour(props.tour, { returnFocus: button.value ?? undefined })
}

// Trocar de página (ou de lista, que mantém este botão montado) encerra o tour da tela anterior.
watch(() => route.fullPath, stopTour)
onBeforeUnmount(stopTour)
</script>

<template>
  <button
    ref="button"
    type="button"
    class="icon-btn help-btn"
    :aria-label="props.label"
    :aria-busy="isLoading ? 'true' : undefined"
    :disabled="isLoading"
    title="Ajuda"
    data-tour="help-button"
    data-test="help-button"
    @click="start"
  >
    <i v-if="isLoading" class="ri-loader-4-line spin" aria-hidden="true"></i>
    <i v-else class="ri-question-line" aria-hidden="true"></i>
  </button>
</template>

<style scoped>
/* Mesmo visual discreto do botão ⋮ (ActionMenu): ghost, neutro, alvo de 44px. */
.help-btn {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  color: var(--color-muted);
}

.help-btn:hover,
.help-btn:active {
  background: var(--color-surface);
  color: var(--color-text);
}

.help-btn:disabled {
  cursor: progress;
}
</style>
