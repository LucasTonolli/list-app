import type { ListRole } from "@/types/models/ListRole";

export interface MemberRaw {
  uuid: string;
  role: ListRole;
  is_owner: boolean;
  joined_at: string | null;
}
