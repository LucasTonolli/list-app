import { ref, readonly, reactive } from "vue"
import type { List } from "@/types/models/List"
import type { ListItem } from "@/types/models/ListItem"
import type { ListFilter, ListRole } from "@/types/models/ListRole"
import { listService } from "@/api/services/lists"
import { itemService } from "@/api/services/item"

const lists = ref<List[]>([])
const isLoading = ref(false)
/** true depois da primeira busca do índice (com sucesso ou não): distingue "sem listas" de "carregando". */
const hasFetched = ref(false)


const createList = async (title: string): Promise<List> => {
  const list: List = await listService.create({
    title
  });

  // Quem cria é sempre o dono, mesmo que a resposta não traga o papel.
  const created: List = { ...list, role: list.role ?? 'owner' }
  lists.value.push(created)
  return created
}

const updateList = async (id: string, newTitle: string) => {
  const list = getListById(id)

  if(!list) return;

  await listService.update(id, {
    title: newTitle
  })

  list.title = newTitle
}

const removeList = async (id: string) => {
  await listService.delete(id)
  lists.value = lists.value.filter(list => list.id !== id)
}

const fetchLists = async () => {
  isLoading.value = true
  try {
    const fresh = await listService.getLists()
    // Preserva os itens já carregados no detalhe: o index não os retorna.
    lists.value = fresh.map(list => ({ ...list, items: getListById(list.id)?.items ?? list.items }))
  } finally {
    isLoading.value = false
    hasFetched.value = true
  }
}

/**
 * Busca as listas de um filtro (minhas / compartilhadas comigo), atualiza o cache com elas
 * e devolve os ids, na ordem da API. A tela monta a lista a partir do cache, então remoções e
 * contagens atualizadas em outro lugar aparecem sem refazer a busca.
 */
const fetchFilteredListIds = async (filter: ListFilter): Promise<string[]> => {
  const fresh = await listService.getLists(filter)
  fresh.forEach(upsertList)
  return fresh.map(list => list.id)
}

const upsertList = (list: List) => {
  const index = lists.value.findIndex(l => l.id === list.id)
  if (index === -1) {
    lists.value.push(list)
    return
  }
  const current = lists.value[index]!
  lists.value[index] = {
    ...list,
    role: list.role ?? current.role,
    items: list.items.length > 0 ? list.items : current.items,
  }
}

/** Remove a lista só do cache (ex.: o usuário saiu ou perdeu o acesso). */
const forgetList = (id: string) => {
  lists.value = lists.value.filter(list => list.id !== id)
}

const leaveList = async (id: string) => {
  await listService.leave(id)
  forgetList(id)
}

const setListRole = (id: string, role: ListRole) => {
  const list = getListById(id)
  if (list) list.role = role
}

const setListMemberCount = (id: string, count: number) => {
  const list = getListById(id)
  if (list) list.sharedWith = count
}

const getListById = (id: string) => {
  return lists.value.find(list => list.id === id)
}

/** Mensagem usada quando uma mutação é barrada por outra operação em andamento na mesma lista. */
export const LIST_BUSY_MESSAGE = 'Aguarde a conclusão da operação em andamento.'

/** Mensagem para HTTP 409: o item mudou desde a última vez que foi carregado. */
export const ITEM_CONFLICT_MESSAGE =
  'Este item foi atualizado em outro aparelho ou por outro membro da lista. Revise as informações antes de continuar.'

/**
 * Revisão dos itens de cada lista: sobe sempre que os itens são gravados no cache. Uma busca
 * que começou antes de uma gravação não pode sobrescrever o que veio depois dela.
 */
const itemsRevision = new Map<string, number>()
/** Listas com ação em massa (desmarcar/excluir concluídos) em andamento. */
const pendingBulk = reactive(new Set<string>())
/** Quantidade de mutações de item único em andamento por lista. */
const pendingItemOps = reactive(new Map<string, number>())

const getRevision = (listId: string) => itemsRevision.get(listId) ?? 0
const bumpRevision = (listId: string) => itemsRevision.set(listId, getRevision(listId) + 1)

const isBulkPending = (listId: string) => pendingBulk.has(listId)
const hasPendingItemOps = (listId: string) => (pendingItemOps.get(listId) ?? 0) > 0

/** Substitui os itens da lista pelo estado vindo da API, mantendo a contagem coerente. */
const replaceItems = (list: List, items: ListItem[]) => {
  list.items = items
  list.itemsCount = items.length
  bumpRevision(list.id)
}

/**
 * Aplica a resposta de uma mutação de item único. Descarta a resposta se o item já não existe
 * (ex.: excluído em massa enquanto a requisição viajava) ou se o cache já tem uma versão mais nova.
 */
const applyItem = (listId: string, updated: ListItem) => {
  const list = getListById(listId)
  if (!list) return
  const index = list.items.findIndex(item => item.id === updated.id)
  if (index === -1) return
  if (list.items[index]!.version > updated.version) return
  list.items.splice(index, 1, updated)
  bumpRevision(listId)
}

/** Registra uma mutação de item único; barrada enquanto houver ação em massa na lista. */
const trackItemOp = async <T>(listId: string, operation: () => Promise<T>): Promise<T> => {
  if (isBulkPending(listId)) throw new Error(LIST_BUSY_MESSAGE)
  pendingItemOps.set(listId, (pendingItemOps.get(listId) ?? 0) + 1)
  try {
    return await operation()
  } finally {
    const remaining = (pendingItemOps.get(listId) ?? 1) - 1
    if (remaining > 0) pendingItemOps.set(listId, remaining)
    else pendingItemOps.delete(listId)
  }
}

/**
 * Busca o detalhe da lista. Por padrão (polling), os itens só são aplicados se nenhuma gravação
 * aconteceu nem está em andamento desde o início da busca; `force` aplica sempre (reconciliação
 * após conflito).
 */
const fetchListById = async (id: string, options: { force?: boolean } = {}) => {
  const revision = getRevision(id)
  const enrichedList = await listService.getById(id);
  const index = lists.value.findIndex(l => l.id === id);
  if (index !== -1) {
    const current = lists.value[index]!
    const stale = !options.force
      && (getRevision(id) !== revision || isBulkPending(id) || hasPendingItemOps(id))
    // O detalhe não retorna o papel do usuário, então mantemos o que veio do index.
    lists.value[index] = {
      ...enrichedList,
      role: enrichedList.role ?? current.role,
      ...(stale ? { items: current.items, itemsCount: current.itemsCount } : {}),
    };
    if (!stale) bumpRevision(id)
  } else {
    // Se por algum motivo a lista não estava no cache, adiciona
    lists.value.push(enrichedList);
    bumpRevision(id)
  }
}


const addItem = async (listId: string, itemName: string, itemDescription: string|null) => {
  if (!getListById(listId)) return;

  const item: ListItem = await trackItemOp(listId, () => itemService.addItem(listId, {
    name: itemName,
    description: itemDescription
  }))
  const list = getListById(listId)
  if (list) replaceItems(list, [...list.items, item])
}

const bulkAddItems = async (listId: string, items: { name: string }[]) => {
  if (!getListById(listId)) return;

  const addedItems = await trackItemOp(listId, () => itemService.bulkAddItems(listId, { items }))
  const list = getListById(listId)
  if (list) replaceItems(list, [...list.items, ...addedItems])
}

const updateItem = async (listId: string, itemId: string, name: string, description: string|null) => {
  const item = getListById(listId)?.items.find(i => i.id === itemId)
  if (!item) return

  // A versão é sempre a última recebida da API: nunca é incrementada aqui.
  const version = item.version || 1
  const updatedItem = await trackItemOp(listId, () => itemService.updateItem(listId, itemId, {
    name,
    description,
    version
  }));

  applyItem(listId, updatedItem)
}

const toggleItem = async (listId: string, itemId: string) => {
  if (!getListById(listId)?.items.some(i => i.id === itemId)) return

  const updatedItem = await trackItemOp(listId, () => itemService.toggleItem(listId, itemId))
  applyItem(listId, updatedItem)
}

/** Remove do cache um item que não existe mais na API. */
const discardItem = (listId: string, itemId: string) => {
  const list = getListById(listId)
  if (list) replaceItems(list, list.items.filter(item => item.id !== itemId))
}

const removeItem = async (listId: string, itemId: string) => {
  if (!getListById(listId)) return;

  await trackItemOp(listId, () => itemService.deleteItem(listId, itemId))
  discardItem(listId, itemId)
}

/**
 * Ação em massa: só começa sem outra operação na lista e substitui os itens pelo estado completo
 * retornado pela API (sem GET adicional). Devolve a quantidade efetivamente afetada.
 */
const runBulk = async (
  listId: string,
  operation: (listId: string) => Promise<{ count: number; items: ListItem[] }>,
): Promise<number> => {
  if (isBulkPending(listId) || hasPendingItemOps(listId)) throw new Error(LIST_BUSY_MESSAGE)

  pendingBulk.add(listId)
  try {
    const { count, items } = await operation(listId)
    // Busca pelo id depois da resposta: o usuário pode ter trocado de lista no meio do caminho.
    const list = getListById(listId)
    if (list) replaceItems(list, items)
    return count
  } finally {
    pendingBulk.delete(listId)
  }
}

const uncheckAllItems = (listId: string) => runBulk(listId, id => itemService.uncheckAll(id))
const deleteCompletedItems = (listId: string) => runBulk(listId, id => itemService.deleteCompleted(id))

/** Esquece o cache (sessão encerrada): outra identidade não pode ver as listas anteriores. */
const resetLists = () => {
  lists.value = []
  hasFetched.value = false
  itemsRevision.clear()
  pendingBulk.clear()
  pendingItemOps.clear()
}

export function useLists() {

  return {
    lists: readonly(lists),
    isLoading,
    hasFetched: readonly(hasFetched),
    fetchLists,
    resetLists,
    fetchFilteredListIds,
    forgetList,
    leaveList,
    setListRole,
    setListMemberCount,
    createList,
    updateList,
    removeList,
    getListById,
    fetchListById,
    addItem,
    bulkAddItems,
    updateItem,
    toggleItem,
    removeItem,
    discardItem,
    uncheckAllItems,
    deleteCompletedItems,
    isBulkPending,
    hasPendingItemOps,
  }
}
