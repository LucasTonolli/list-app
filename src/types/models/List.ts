import type { ListItem } from "./ListItem"
import type { ListRole } from "./ListRole"

export interface List{
  id: string,
  title: string
  /** Papel do usuário atual; null quando ainda não é conhecido (ex.: lista vinda só do detalhe). */
  role: ListRole | null,
  itemsCount: number,
  /** Total de membros, incluindo o dono. */
  sharedWith: number,
  items: ListItem[],
  createdAt: null|string
  updatedAt: null|string
}
