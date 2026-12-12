<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const emit = defineEmits<{
  (e: 'share-list'): void
  (e: 'create-list'): void
}>()

const route = useRoute()
const router = useRouter()

// Compartilhar fica disponível no detalhe e na tela de membros (onde os convites são listados).
const isListDetail = computed(() => route.name === 'list' || route.name === 'list-members')
const isHome = computed(() => route.name === 'lists-index')
const isSettings = computed(() => route.name === 'settings')
</script>

<template>
  <nav class="bottom-nav" aria-label="Navegação principal">
    <button
      type="button"
      class="nav-item"
      :class="{ active: isHome }"
      :aria-current="isHome ? 'page' : undefined"
      @click="router.push({ name: 'lists-index' })"
    >
      <i :class="isHome ? 'ri-home-5-fill' : 'ri-home-5-line'" aria-hidden="true"></i>
      <span>Início</span>
    </button>

    <button
      v-if="isListDetail"
      type="button"
      class="nav-item"
      data-tour="share-list"
      @click="emit('share-list')"
    >
      <i class="ri-user-add-line" aria-hidden="true"></i>
      <span>Compartilhar</span>
    </button>

    <button type="button" class="nav-item" @click="emit('create-list')">
      <i class="ri-add-circle-line" aria-hidden="true"></i>
      <span>Nova lista</span>
    </button>

    <button
      type="button"
      class="nav-item"
      :class="{ active: isSettings }"
      :aria-current="isSettings ? 'page' : undefined"
      data-test="nav-settings"
      @click="router.push({ name: 'settings' })"
    >
      <i :class="isSettings ? 'ri-settings-3-fill' : 'ri-settings-3-line'" aria-hidden="true"></i>
      <span>Configurações</span>
    </button>
  </nav>
</template>

<style scoped>
.bottom-nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-sm) var(--space-md);
  padding-bottom: calc(var(--space-sm) + env(safe-area-inset-bottom));
  background: var(--color-bg);
  border-top: 1px solid var(--color-border);
  z-index: 100;
}

.nav-item {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  font-size: 0.7rem;
  color: var(--color-muted);
  padding: var(--space-xs) 0;
  border-radius: var(--radius-sm);
  transition: color 0.15s;
}

.nav-item span {
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-item i {
  font-size: 1.4rem;
}

.nav-item:hover,
.nav-item:active,
.nav-item.active {
  color: var(--color-primary-dark);
}

.nav-item.active span {
  font-weight: 600;
}
</style>
