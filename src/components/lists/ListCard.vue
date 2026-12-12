<script setup lang="ts">
import type { List } from '@/types/models/List'
import type { DeepReadonly } from 'vue';

defineProps<{
  list: DeepReadonly<List>
}>()

const emit = defineEmits<{
  (e: 'open', id: string): void
}>()
</script>

<template>
  <article class="card" @click="emit('open', list.id)">
    <div class="card-header">
      <h3>{{ list.title }}</h3>
      <i class="ri-arrow-right-s-line"></i>
    </div>

    <p class="meta">
      <span>{{ list.itemsCount }} itens</span>
      <span v-if="list.sharedWith > 1">
        · <i class="ri-team-line"></i> {{ list.sharedWith }} membros
      </span>
      <span v-if="list.role === 'editor'" class="shared-badge" data-test="shared-badge">
        Compartilhada
      </span>
    </p>
  </article>
</template>

<style scoped>
.card {
  background: var(--color-bg);
  border-radius: var(--radius-md);
  padding: var(--space-md);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  cursor: pointer;
}

.card:active {
  transform: scale(0.98);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-header h3 {
  font-size: 1rem;
}

.shared-badge {
  margin-left: var(--space-xs);
  font-size: 0.75rem;
  font-weight: 500;
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-primary), #fff 85%);
  color: var(--color-primary-dark);
}

.meta {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin-top: var(--space-xs);
  color: var(--color-muted);
  font-size: 0.875rem;
}
</style>
