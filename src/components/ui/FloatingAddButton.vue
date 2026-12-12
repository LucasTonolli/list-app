<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useFabPosition } from '@/composables/useFabPosition';

  const props = defineProps<{
    /** Menu de ações aberto: o ícone vira "fechar". */
    expanded?: boolean
    /** id do menu controlado, para aria-controls. */
    controls?: string
  }>()

  const emit = defineEmits<{
    (e: 'click'): void
    (e: 'drag-start'): void
  }>()

  const { position, isDragging, startDrag } = useFabPosition()
  const button = ref<HTMLButtonElement | null>(null)

  const style = computed(() => ({
    left: `${position.value.x}px`,
    top: `${position.value.y}px`,
  }))

  function onPointerDown(event: PointerEvent) {
    startDrag(event, {
      onClick: () => emit('click'),
      onDragStart: () => emit('drag-start'),
    })
  }

  // Ponteiro já é tratado no pointerdown/up; aqui só entra a ativação por teclado (detail === 0).
  function onClick(event: MouseEvent) {
    if (event.detail === 0) emit('click')
  }

  defineExpose({ focus: () => button.value?.focus() })
</script>

<template>
  <button
    ref="button"
    type="button"
    class="fab"
    :class="{ dragging: isDragging, expanded: props.expanded }"
    :style="style"
    :aria-label="props.expanded ? 'Fechar opções de adição' : 'Adicionar itens'"
    :aria-expanded="props.expanded ? 'true' : 'false'"
    :aria-controls="props.expanded ? props.controls : undefined"
    title="Toque para adicionar · arraste para mover"
    data-test="fab"
    data-tour="add-items"
    @pointerdown="onPointerDown"
    @click="onClick"
  >
    <i class="ri-add-line icon" aria-hidden="true"></i>
  </button>
</template>



<style scoped>
.fab {
  position: fixed;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--color-primary);
  color: white;
  font-size: 1.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  cursor: grab;
  z-index: 95;
  transition: box-shadow 0.15s, transform 0.15s, background-color 0.15s;
}

.fab:active {
  transform: scale(0.96);
}

.fab.expanded {
  background: var(--color-primary-dark);
}

/* O "+" girado 45° vira um "×": troca discreta, sem segundo ícone. */
.icon {
  display: inline-block;
  transition: transform 0.2s ease;
}

.fab.expanded .icon {
  transform: rotate(45deg);
}

/* Feedback de reposicionamento: o botão "levanta" enquanto é arrastado. */
.fab.dragging {
  cursor: grabbing;
  transform: scale(1.06);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.22);
  transition: none;
}

@media (prefers-reduced-motion: reduce) {
  .fab,
  .icon {
    transition: none;
  }
}
</style>
