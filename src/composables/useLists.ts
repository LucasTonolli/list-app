import { ref, readonly } from "vue"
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

const fetchListById = async (id: string) => {

  const enrichedList = await listService.getById(id);
  const index = lists.value.findIndex(l => l.id === id);
  if (index !== -1) {
    // Atualiza a lista existente com os itens detalhados.
    // O detalhe não retorna o papel do usuário, então mantemos o que veio do index.
    lists.value[index] = { ...enrichedList, role: enrichedList.role ?? lists.value[index]!.role };
  } else {
    // Se por algum motivo a lista não estava no cache, adiciona
    lists.value.push(enrichedList);
  }
}


const addItem = async (listId: string, itemName: string, itemDescription: string|null) => {
  const list = getListById(listId)

  if(!list) return;

  const item: ListItem = await itemService.addItem(listId, {
    name: itemName,
    description: itemDescription
  })
  list.items.push(item)
}

const bulkAddItems = async (listId: string, items: { name: string }[]) => {
  const list = getListById(listId)

  if(!list) return;

  const addedItems = await itemService.bulkAddItems(listId, { items })
  list.items.push(...addedItems)

}

const updateItem = async (listId: string, itemId: string, name: string, description: string|null) => {
  const list = getListById(listId)

  if(!list) return

  const index = list.items.findIndex(item => item.id === itemId)

  if(index === -1) return

  const item = list.items[index]
  const version = item?.version || 1
  const updatedItem = await itemService.updateItem(listId, itemId, {
    name,
    description,
    version
  });

  list.items.splice(index, 1, updatedItem)
}

const toggleItem = async (listId: string, itemId: string) => {
  const list = getListById(listId)
  if(!list) return

  const index = list.items.findIndex(l => l.id === itemId);

  if (index === -1)  return

  const updatedItem = await itemService.toggleItem(listId, itemId)
  list.items.splice(index, 1, updatedItem)
}

const removeItem = async (listId: string, itemId: string) => {
  const list = getListById(listId)

  if(!list) return;

  await itemService.deleteItem(listId, itemId)
  list.items = list.items.filter(item => item.id !== itemId)
}

/** Esquece o cache (sessão encerrada): outra identidade não pode ver as listas anteriores. */
const resetLists = () => {
  lists.value = []
  hasFetched.value = false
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
    removeItem
  }
}
