<script setup lang="ts">
import type { List } from '@/types/models/List';
import { useRoute } from 'vue-router';
import ListActionsMenu from '@/components/lists/ListActionsMenu.vue';

defineProps<{
  currentList: List|undefined
}>()

const emit = defineEmits<{
  (e: 'select-list'): void
}>()

// Na tela inicial as listas já estão visíveis e em Configurações não há lista ativa:
// o seletor só faz sentido nas telas de lista.
const route = useRoute()
const HIDDEN_ON = ['lists-index', 'settings']
</script>


<template>
  <header v-if="!HIDDEN_ON.includes(String(route.name))" class="header" data-app-header>
    <button type="button" class="list-select" @click="emit('select-list')" aria-label="Selecionar lista">
      <span class="name">{{ currentList?.title ?? 'Selecionar lista' }}</span>
      <i class="ri-arrow-down-s-line" aria-hidden="true"></i>
    </button>

    <!-- Ações da lista inteira: só no detalhe, separadas das ações de criação (FAB). -->
    <ListActionsMenu v-if="route.name === 'list' && currentList" :list="currentList" />
  </header>
</template>


<style scoped>
.header {
  display: flex;
  gap: var(--space-sm);
  align-items: center;
  justify-content: space-between;
  padding: var(--space-xs) var(--space-md);
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}

.list-select {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  min-height: 44px;
  font-size: 1rem;
  font-weight: 500;
}

.name {
  max-width: 220px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

</style>
