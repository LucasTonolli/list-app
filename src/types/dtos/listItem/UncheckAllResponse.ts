import type { ListItemRaw } from "./ListItemRaw";

/** Resposta de POST /lists/{list}/items/uncheck-all: todos os itens da lista após a operação. */
export interface UncheckAllResponse {
  unchecked: number
  items: ListItemRaw[]
}
