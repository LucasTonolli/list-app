import type { ListRole } from "@/types/models/ListRole";

export interface MemberRaw {
  uuid: string;
  display_name: string | null;
  role: ListRole;
  is_owner: boolean;
  joined_at: string | null;
}
