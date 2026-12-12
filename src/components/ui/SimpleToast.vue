<script setup lang="ts">
import { computed } from 'vue'
import { useNotification, type NotificationType, type Toast } from '@/composables/useNotification'

const { toasts, dismissNotification, pauseNotification, resumeNotification } = useNotification()

const VARIANTS: Record<NotificationType, { icon: string; label: string }> = {
  success: { icon: 'ri-checkbox-circle-fill', label: 'Sucesso' },
  error: { icon: 'ri-error-warning-fill', label: 'Erro' },
  warning: { icon: 'ri-alert-fill', label: 'Atenção' },
  info: { icon: 'ri-information-fill', label: 'Informação' },
}

// Erros são anunciados de imediato (alert); o resto espera o leitor de tela terminar (status).
const urgent = computed(() => toasts.value.filter((toast) => toast.type === 'error'))
const polite = computed(() => toasts.value.filter((toast) => toast.type !== 'error'))

const regions = computed(() => [
  { key: 'urgent', role: 'alert', live: 'assertive', items: urgent.value },
  { key: 'polite', role: 'status', live: 'polite', items: polite.value },
] as const)

function variant(toast: Toast) {
  return VARIANTS[toast.type]
}
</script>

<template>
  <!-- As regiões ficam sempre no DOM: leitores de tela só anunciam mudanças em regiões já existentes. -->
  <div class="toast-stack">
    <TransitionGroup
      v-for="region in regions"
      :key="region.key"
      tag="div"
      name="toast"
      class="toast-region"
      :role="region.role"
      :aria-live="region.live"
      :data-test="`toast-region-${region.key}`"
    >
      <div
        v-for="toast in region.items"
        :key="toast.id"
        class="toast"
        :class="toast.type"
        data-test="toast"
        @pointerenter="pauseNotification(toast.id)"
        @pointerleave="resumeNotification(toast.id)"
        @focusin="pauseNotification(toast.id)"
        @focusout="resumeNotification(toast.id)"
      >
        <i :class="variant(toast).icon" class="toast-icon" aria-hidden="true"></i>
        <p class="toast-message">
          <span class="sr-only">{{ variant(toast).label }}: </span>{{ toast.message }}
        </p>
        <button
          type="button"
          class="toast-close"
          aria-label="Fechar notificação"
          @click="dismissNotification(toast.id)"
        >
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
/* Acima da navegação inferior: não cobre o cabeçalho nem as abas da nav. */
.toast-stack {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(var(--bottom-nav-height) + var(--space-sm) + env(safe-area-inset-bottom));
  z-index: 2000;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-xs);
  padding: 0 var(--space-md);
  pointer-events: none;
}

.toast-region {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  width: 100%;
  max-width: 420px;
}

.toast-region:empty {
  display: none;
}

.toast {
  --toast-accent: var(--color-primary);

  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-xs) var(--space-xs) var(--space-xs) var(--space-sm);
  background: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-left: 3px solid var(--toast-accent);
  border-radius: var(--radius-md);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  pointer-events: auto;
}

/* Tons escuros o bastante para 3:1 (ícone) sobre o fundo branco. */
.toast.success { --toast-accent: #15803d; }
.toast.error { --toast-accent: #dc2626; }
.toast.warning { --toast-accent: #b45309; }
.toast.info { --toast-accent: var(--color-primary); }

.toast-icon {
  flex-shrink: 0;
  font-size: 1.25rem;
  color: var(--toast-accent);
}

.toast-message {
  flex: 1;
  min-width: 0;
  font-size: 0.9rem;
  font-weight: 500;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.toast-close {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: var(--radius-sm);
  font-size: 1.1rem;
  color: var(--color-muted);
}

.toast-close:hover {
  background: var(--color-surface);
  color: var(--color-text);
}

/* Transição discreta: leve deslocamento + opacidade. */
.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: opacity 0.1s linear;
  }

  .toast-enter-from,
  .toast-leave-to {
    transform: none;
  }
}
</style>
