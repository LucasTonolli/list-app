<script setup lang="ts">
import type { List } from '@/types/models/List';
import { useRoute } from 'vue-router';
import { computed } from 'vue';
import ListActionsMenu from '@/components/lists/ListActionsMenu.vue';
import HelpButton from '@/components/help/HelpButton.vue';
import { buildListTour } from '@/tours/list.tour';

const props = defineProps<{
  currentList: List|undefined
}>()

const emit = defineEmits<{
  (e: 'select-list'): void
}>()

// Na tela inicial as listas já estão visíveis e em Configurações não há lista ativa:
// o seletor só faz sentido nas telas de lista.
const route = useRoute()
const HIDDEN_ON = ['lists-index', 'settings']

// Convites são exclusivos do dono: a etapa de compartilhamento só aparece para ele.
const listTour = computed(() => buildListTour({ canShare: props.currentList?.role === 'owner' }))
</script>


<template>
  <header v-if="!HIDDEN_ON.includes(String(route.name))" class="header" data-app-header>
    <button type="button" class="list-select" data-tour="list-selector" @click="emit('select-list')" aria-label="Selecionar lista">
      <span class="name">{{ currentList?.title ?? 'Selecionar lista' }}</span>
      <i class="ri-arrow-down-s-line" aria-hidden="true"></i>
    </button>

    <!-- Ações da lista inteira: só no detalhe, separadas das ações de criação (FAB). -->
    <div v-if="route.name === 'list' && currentList" class="header-actions">
      <HelpButton :tour="listTour" label="Ajuda sobre esta lista" />
      <ListActionsMenu :list="currentList" />
    </div>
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

.header-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.name {
  max-width: 220px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

</style>
