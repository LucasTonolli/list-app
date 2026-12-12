<script setup lang="ts">
import type { List } from '@/types/models/List'
import type { DeepReadonly } from 'vue';
import { pluralize } from '@/utils/pluralize'

defineProps<{
  list: DeepReadonly<List>
}>()

const emit = defineEmits<{
  (e: 'open', id: string): void
}>()
</script>

<template>
  <article class="card">
    <div class="content">
      <h3>
        <!-- O ::after deste botão cobre o card inteiro: toda a área é clicável e focável. -->
        <button type="button" class="card-link" @click="emit('open', list.id)">
          {{ list.title }}
        </button>
      </h3>

      <p class="meta">
        <span>{{ pluralize(list.itemsCount, 'item', 'itens') }}</span>
        <span v-if="list.sharedWith > 1">
          · <i class="ri-team-line" aria-hidden="true"></i> {{ pluralize(list.sharedWith, 'membro', 'membros') }}
        </span>
        <span v-if="list.role === 'editor'" class="shared-badge" data-test="shared-badge">
          Compartilhada
        </span>
      </p>
    </div>

    <i class="ri-arrow-right-s-line chevron" aria-hidden="true"></i>
  </article>
</template>

<style scoped>
.card {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  background: var(--color-bg);
  border-radius: var(--radius-md);
  padding: var(--space-sm) var(--space-md);
  min-height: 64px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: background-color 0.15s ease, transform 0.05s ease;
}

.card:hover {
  background: var(--color-surface);
}

.card:active {
  transform: scale(0.98);
}

.card:focus-within {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.content {
  flex: 1;
  min-width: 0;
}

h3 {
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.3;
}

.card-link {
  display: block;
  width: 100%;
  text-align: left;
  color: inherit;
  font-weight: inherit;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-link::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
}

/* O contorno de foco fica no card inteiro (via :focus-within). */
.card-link:focus-visible {
  outline: none;
}

.chevron {
  flex-shrink: 0;
  font-size: 1.25rem;
  color: var(--color-muted);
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
  margin-top: 2px;
  color: var(--color-muted);
  font-size: 0.875rem;
}
</style>
