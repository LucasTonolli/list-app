import client from "@/api/client";
import type { ListItem } from "@/types/models/ListItem";
import type { ListItemRaw } from "@/types/dtos/listItem/ListItemRaw";
import type { ListItemResponse } from "@/types/dtos/listItem/ListItemResponseDTO";
import type { ListItemsResponse } from "@/types/dtos/listItem/ListItemsResponseDTO";
import type { UncheckAllResponse } from "@/types/dtos/listItem/UncheckAllResponse";
import type { DeleteCompletedResponse } from "@/types/dtos/listItem/DeleteCompletedResponse";

export const itemService = {
  async addItem(listId: string, payload: { name: string; description: string | null }): Promise<ListItem> {
    const { data } = await client.post<ListItemResponse>(`/lists/${listId}/items`, payload);
    return this.transform(data.item);
  },

  async bulkAddItems(listId: string, payload: { items: { name: string }[] }): Promise<ListItem[]> {
    const { data } = await client.post<ListItemsResponse>(`/lists/${listId}/items/bulk`, payload);
    return data.items.map(raw => this.transform(raw));
  },

  async toggleItem(listId: string, itemId: string): Promise<ListItem> {
    const { data } = await client.patch<ListItemResponse>(`/lists/${listId}/items/${itemId}/toggle`);
    return this.transform(data.item);
  },

  async updateItem(listId: string, itemId: string, payload: { name: string; description: string | null , version: number}): Promise<ListItem> {
    const { data } = await client.put<ListItemResponse>(`/lists/${listId}/items/${itemId}`, payload);
    return this.transform(data.item);
  },

  async deleteItem(listId: string, itemId: string): Promise<void> {
    await client.delete(`/lists/${listId}/items/${itemId}`);
  },

  /** Desmarca os concluídos. `items` é o estado completo da lista após a operação. */
  async uncheckAll(listId: string): Promise<{ count: number; items: ListItem[] }> {
    const { data } = await client.post<UncheckAllResponse>(`/lists/${listId}/items/uncheck-all`);
    return { count: data.unchecked, items: data.items.map(raw => this.transform(raw)) };
  },

  /** Exclui os concluídos. `items` são os itens que restaram na lista. */
  async deleteCompleted(listId: string): Promise<{ count: number; items: ListItem[] }> {
    const { data } = await client.delete<DeleteCompletedResponse>(`/lists/${listId}/items/completed`);
    return { count: data.deleted, items: data.items.map(raw => this.transform(raw)) };
  },

  transform(raw: ListItemRaw): ListItem {

    return {
      id: raw.uuid,
      listId: raw.list_uuid,
      name: raw.name,
      description: raw.description,
      checked: raw.completed,
      version: raw.version,
      lockedAt: raw.locked_at,
      lockedBy: raw.locked_by,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at
    };
  }
}
