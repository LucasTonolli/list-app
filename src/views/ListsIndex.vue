<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useLists } from '@/composables/useLists'
import { getApiErrorMessage } from '@/api/client'
import ListCard from '@/components/lists/ListCard.vue'
import type { ListFilter } from '@/types/models/ListRole'

type FilterTab = 'all' | ListFilter

const FILTER_TABS: { value: FilterTab; label: string; empty: string }[] = [
  { value: 'all', label: 'Todas', empty: 'Nenhuma lista' },
  { value: 'owned', label: 'Minhas', empty: 'Você ainda não criou nenhuma lista' },
  { value: 'shared', label: 'Compartilhadas comigo', empty: 'Nenhuma lista compartilhada com você' },
]

const router = useRouter()
const { lists, fetchFilteredListIds } = useLists()

const activeFilter = ref<FilterTab>('all')
const filteredIds = ref<string[]>([])
const filterLoading = ref(false)
const filterError = ref<string | null>(null)
let filterRequest = 0

const hasLists = computed(() => lists.value.length > 0)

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
    <!-- EMPTY STATE -->
    <div v-if="!hasLists" class="empty-state">
      <h1>✨ Bem-vindo</h1>
      <p>
        Crie listas para organizar tarefas,
        compras e ideias em um só lugar.
      </p>

      <button type="button" class="btn primary" aria-label="Criar lista" @click="emit('create-list')">
        <i class="ri-add-line"></i>
        Criar primeira lista
      </button>
    </div>

    <!-- LISTS OVERVIEW -->
    <div v-else>
      <header class="intro">
        <h1>📋 Suas listas</h1>
        <p>Organize tudo em um lugar</p>
      </header>

      <div class="filter-tabs" role="tablist" aria-label="Filtrar listas">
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
      <div v-else class="lists-grid">
        <ListCard
          v-for="list in visibleLists"
          :key="list.id"
          :list="list"
          @open="openList"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.lists-index {
  padding: var(--space-md);
}

/* EMPTY STATE */
.empty-state {
  text-align: center;
  padding: var(--space-lg) var(--space-md);
}

.empty-state h1 {
  margin-bottom: var(--space-sm);
}

.empty-state p {
  color: var(--color-muted);
  margin-bottom: var(--space-lg);
}

.empty-state .btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
}

/* INTRO */
.intro {
  margin-bottom: var(--space-md);
}

.intro p {
  color: var(--color-muted);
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
  flex: 1;
  padding: var(--space-xs);
  border-radius: var(--radius-sm);
  font-size: 0.85rem;
  color: var(--color-muted);
}

.filter-tab.active {
  background: var(--color-bg);
  color: var(--color-text, #1f2937);
  font-weight: 500;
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
  gap: var(--space-md);
}
</style>
