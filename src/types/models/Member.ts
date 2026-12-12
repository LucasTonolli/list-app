import type { ListRole } from "./ListRole"

export interface Member {
  id: string,
  role: ListRole,
  isOwner: boolean,
  joinedAt: string | null
}
