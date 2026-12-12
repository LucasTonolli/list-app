<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useLists } from '@/composables/useLists'
import { getApiErrorMessage } from '@/api/client'
import ListCard from '@/components/lists/ListCard.vue'
import HelpButton from '@/components/help/HelpButton.vue'
import { homeTour } from '@/tours/home.tour'
import type { ListFilter } from '@/types/models/ListRole'

type FilterTab = 'all' | ListFilter

const FILTER_TABS: { value: FilterTab; label: string; empty: string }[] = [
  { value: 'all', label: 'Todas', empty: 'Nenhuma lista' },
  { value: 'owned', label: 'Minhas', empty: 'Você ainda não criou nenhuma lista' },
  { value: 'shared', label: 'Compartilhadas', empty: 'Nenhuma lista compartilhada com você' },
]

const router = useRouter()
const { lists, hasFetched, fetchFilteredListIds } = useLists()

const activeFilter = ref<FilterTab>('all')
const filteredIds = ref<string[]>([])
const filterLoading = ref(false)
const filterError = ref<string | null>(null)
let filterRequest = 0

const hasLists = computed(() => lists.value.length > 0)
// Só é "vazio" depois que a primeira busca terminou; antes disso é carregamento.
const isInitialLoading = computed(() => !hasFetched.value && !hasLists.value)

// As listas exibidas vêm sempre do cache: assim, sair de uma lista ou mudar a contagem
// de membros em outra tela já aparece aqui sem nova busca.
const visibleLists = computed(() => {
  if (activeFilter.value === 'all') return lists.value
  const byId = new Map(lists.value.map((list) => [list.id, list]))
  return filteredIds.value.map((id) => byId.get(id)).filter((list) => list !== undefined)
})

const emptyMessage = computed(
  () => FILTER_TABS.find((tab) => tab.value === activeFilter.value)?.empty ?? '',
)

const emit = defineEmits<{
  (e: 'create-list'): void
}>()

async function loadFilter() {
  const filter = activeFilter.value
  filterError.value = null
  if (filter === 'all') return

  const request = ++filterRequest
  filterLoading.value = true
  try {
    const ids = await fetchFilteredListIds(filter)
    if (request === filterRequest) filteredIds.value = ids
  } catch (error) {
    if (request === filterRequest) filterError.value = getApiErrorMessage(error)
  } finally {
    if (request === filterRequest) filterLoading.value = false
  }
}

function selectFilter(filter: FilterTab) {
  if (filter === activeFilter.value) return
  activeFilter.value = filter
  filteredIds.value = []
  loadFilter()
}

function openList(id: string) {
  router.push({ name: 'list', params: { id } })
}
</script>

<template>
  <section class="lists-index">
    <!-- INITIAL LOADING (o overlay global cobre a tela; aqui só evitamos piscar o estado vazio) -->
    <p v-if="isInitialLoading" class="state" data-test="initial-loading">Carregando listas...</p>

    <!-- EMPTY STATE: nenhuma lista (diferente de um filtro sem resultados) -->
    <div v-else-if="!hasLists" class="empty-state" data-test="empty-state">
      <span class="empty-icon" aria-hidden="true">
        <i class="ri-list-check-2"></i>
      </span>
      <h1>Crie sua primeira lista</h1>
      <p>Organize suas tarefas, compras e ideias em listas personalizadas.</p>

      <button
        type="button"
        class="btn primary empty-action"
        data-test="empty-create-list"
        @click="emit('create-list')"
      >
        <i class="ri-add-line" aria-hidden="true"></i>
        Criar lista
      </button>
    </div>

    <!-- LISTS OVERVIEW -->
    <div v-else>
      <header class="page-header">
        <h1>Suas listas</h1>
        <div class="header-actions">
          <HelpButton :tour="homeTour" label="Ajuda sobre suas listas" />
          <button
            type="button"
            class="btn primary new-list"
            data-test="header-create-list"
            data-tour="create-list"
            @click="emit('create-list')"
          >
            <i class="ri-add-line" aria-hidden="true"></i>
            Nova lista
          </button>
        </div>
      </header>

      <div class="filter-tabs" role="tablist" aria-label="Filtrar listas" data-tour="list-filters">
        <button
          v-for="tab in FILTER_TABS"
          :key="tab.value"
          type="button"
          role="tab"
          class="filter-tab"
          :class="{ active: activeFilter === tab.value }"
          :aria-selected="activeFilter === tab.value"
          :data-test="`filter-${tab.value}`"
          @click="selectFilter(tab.value)"
        >
          {{ tab.label }}
        </button>
      </div>

      <p v-if="filterLoading" class="state" data-test="filter-loading">Carregando listas...</p>
      <div v-else-if="filterError" class="state error" data-test="filter-error">
        <p>Erro ao carregar listas: {{ filterError }}</p>
        <button type="button" class="btn ghost" @click="loadFilter">Tentar novamente</button>
      </div>
      <p v-else-if="visibleLists.length === 0" class="empty" data-test="filter-empty">
        {{ emptyMessage }}
      </p>
      <ul v-else class="lists-grid">
        <li v-for="list in visibleLists" :key="list.id">
          <ListCard :list="list" @open="openList" />
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
/* EMPTY STATE
   Centralizado na área útil: altura da tela menos o padding do .container
   (que já reserva a navegação inferior) e a safe area. */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(
    100dvh - var(--space-md) * 2 - var(--bottom-nav-height) - env(safe-area-inset-bottom)
  );
  padding: var(--space-lg) var(--space-md);
  text-align: center;
}

.empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  margin-bottom: var(--space-md);
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-primary), #fff 88%);
  color: var(--color-primary-dark);
  font-size: 2rem;
}

.empty-state h1 {
  font-size: 1.25rem;
  line-height: 1.3;
  margin-bottom: var(--space-xs);
}

.empty-state p {
  max-width: 32ch;
  color: var(--color-muted);
  margin-bottom: var(--space-lg);
}

.empty-action {
  min-height: var(--control-height);
  padding-inline: var(--space-lg);
}

/* PAGE HEADER */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  margin-bottom: var(--space-md);
}

.page-header h1 {
  font-size: 1.25rem;
  line-height: 1.3;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.new-list {
  flex-shrink: 0;
  min-height: 44px;
}

/* FILTER TABS */
.filter-tabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  margin-bottom: var(--space-md);
  background: var(--color-border);
  border-radius: var(--radius-md);
}

.filter-tab {
  flex: 1 1 0;
  min-width: 0;
  min-height: 44px;
  padding: 0 var(--space-xs);
  border-radius: var(--radius-sm);
  font-size: 0.875rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--color-text);
  transition: background-color 0.15s ease;
}

.filter-tab:not(.active):hover,
.filter-tab:not(.active):active {
  background: var(--color-surface);
}

.filter-tab.active {
  background: var(--color-bg);
  color: var(--color-primary-dark);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.state {
  color: var(--color-muted);
  text-align: center;
  padding: var(--space-md);
}

.state.error {
  color: var(--color-danger);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-xs);
}

/* GRID */
.lists-grid {
  display: grid;
  gap: var(--space-sm);
  list-style: none;
}
</style>
