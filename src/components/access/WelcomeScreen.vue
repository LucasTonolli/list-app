<script setup lang="ts">
import { ref } from 'vue'

const emit = defineEmits<{
  (e: 'start'): void
  (e: 'pair'): void
}>()

const heading = ref<HTMLHeadingElement | null>(null)
defineExpose({ focusHeading: () => heading.value?.focus() })
</script>

<template>
  <section class="access-screen welcome" aria-labelledby="welcome-title">
    <span class="access-icon" aria-hidden="true">
      <i class="ri-list-check-2"></i>
    </span>

    <h1 id="welcome-title" ref="heading" tabindex="-1">Suas listas, sempre com você</h1>
    <p class="lead">
      Organize tarefas, compras e ideias em um só lugar, sem precisar criar uma conta tradicional.
    </p>

    <div class="actions">
      <button type="button" class="btn primary" data-test="welcome-start" @click="emit('start')">
        Começar a usar
      </button>
      <button
        type="button"
        class="btn outline"
        aria-describedby="welcome-pair-hint"
        data-test="welcome-pair"
        @click="emit('pair')"
      >
        <i class="ri-smartphone-line" aria-hidden="true"></i>
        Já utilizo o app
      </button>
      <p id="welcome-pair-hint" class="hint">
        Conecte este aparelho às suas listas usando um código de pareamento.
      </p>
    </div>
  </section>
</template>

<style scoped>
.welcome {
  align-items: center;
  justify-content: center;
  text-align: center;
}

.lead {
  max-width: 34ch;
  color: var(--color-muted);
  margin-bottom: var(--space-lg);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  width: 100%;
  max-width: 320px;
}

.actions .btn {
  min-height: var(--control-height);
}

.hint {
  font-size: 0.85rem;
  color: var(--color-muted);
}
</style>
