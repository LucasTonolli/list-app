import type { SaveListDTO } from "@/types/dtos/list/SaveListDTO";
import client from "@/api/client";
import type { List } from "@/types/models/List";
import type { ListResponse } from "@/types/dtos/list/ListResponseDTO";
import { itemService } from "./item";
import type { ListRaw } from "@/types/dtos/list/ListRaw";
import type { ListsResponse } from "@/types/dtos/list/ListsResponse";
import type { ListFilter } from "@/types/models/ListRole";
import type { Member } from "@/types/models/Member";
import type { MemberRaw } from "@/types/dtos/member/MemberRaw";
import type { MembersResponse } from "@/types/dtos/member/MembersResponse";


export const listService = {
  async getLists(filter?: ListFilter): Promise<List[]> {
    const { data } = await client.get<ListsResponse>("/lists", {
      params: filter ? { filter } : undefined,
    });
    return data.lists.map(list => (this.transform(list)));
  },

  async getById(id: string): Promise<List> {
    const { data } = await client.get<ListResponse>(`/lists/${id}`);
    return this.transform(data.list);
  },

  async create(payload: SaveListDTO): Promise<List> {
    const { data } = await client.post<ListResponse>("/lists", payload);
    return this.transform(data.list);
  },

  async update(id: string, payload: SaveListDTO): Promise<List> {
    const { data } = await client.patch<ListResponse>(`/lists/${id}`, payload);
    return this.transform(data.list);
  },

  async delete(id: string): Promise<void> {
    await client.delete(`/lists/${id}`);
  },

  async getMembers(listId: string): Promise<Member[]> {
    const { data } = await client.get<MembersResponse>(`/lists/${listId}/members`);
    return data.members.map(member => this.transformMember(member));
  },

  async removeMember(listId: string, userId: string): Promise<void> {
    await client.delete(`/lists/${listId}/members/${userId}`);
  },

  async leave(listId: string): Promise<void> {
    await client.post(`/lists/${listId}/leave`);
  },

  transformMember(raw: MemberRaw): Member {
    return {
      id: raw.uuid,
      displayName: raw.display_name ?? null,
      role: raw.role,
      isOwner: raw.is_owner,
      joinedAt: raw.joined_at
    };
  },

  transform(raw: ListRaw): List {
    return {
      id: raw.uuid,
      title: raw.title,
      role: raw.role ?? null,
      itemsCount: raw.items_count,
      sharedWith: raw.shared_with_count,
      items: raw.items && raw.items?.length > 0 ? raw.items.map(item => (itemService.transform(item))) : [],
      createdAt: raw.created_at,
      updatedAt: raw.updated_at
    };
  }
}
