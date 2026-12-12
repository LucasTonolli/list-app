import type { ListRole } from "./ListRole"

export interface Member {
  id: string,
  /** Apelido opcional; não é único entre membros. */
  displayName: string | null,
  role: ListRole,
  isOwner: boolean,
  joinedAt: string | null
}
