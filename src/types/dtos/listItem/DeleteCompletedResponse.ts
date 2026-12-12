import type { ListItemRaw } from "./ListItemRaw";

/** Resposta de DELETE /lists/{list}/items/completed: os itens que restaram na lista. */
export interface DeleteCompletedResponse {
  deleted: number
  items: ListItemRaw[]
}
