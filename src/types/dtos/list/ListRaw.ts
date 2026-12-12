import type { ListItemRaw } from "../listItem/ListItemRaw";
import type { ListRole } from "@/types/models/ListRole";

export interface ListRaw {
  uuid: string;
  title: string;
  /** Papel do usuário autenticado. Só vem no index (GET /lists), não no detalhe. */
  role?: ListRole;
  items_count: number;
  items?: ListItemRaw[];
  shared_with_count: number;
  created_at: string;
  updated_at: string;
}
