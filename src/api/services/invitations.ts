import client from "@/api/client";
import type { CreateInvitation } from "@/types/models/CreateInvitation";
import type { CreateInvitationRaw } from "@/types/dtos/invitation/CreateInvitationRaw";
import type { CreateInvitationResponse } from "@/types/dtos/invitation/CreateInvitationResponse";
import type { GetInvitation } from "@/types/models/GetInvitation";
import type { GetInvitationRaw } from "@/types/dtos/invitation/GetInvitationRaw";
import type { ActiveInvitation } from "@/types/models/ActiveInvitation";
import type { ActiveInvitationRaw } from "@/types/dtos/invitation/ActiveInvitationRaw";
import type { ActiveInvitationsResponse } from "@/types/dtos/invitation/ActiveInvitationsResponse";


export const invitationService = {
  async create(listId: string, useQuantity: number | null, expiresInMinutes: number): Promise<CreateInvitation> {
    const {data} = await client.post<CreateInvitationResponse>(`/lists/${listId}/invitations`, {
      max_uses: useQuantity,
      expires_in_minutes: expiresInMinutes,
    });
    return this.transformCreateInvitationRaw(data.invitation)
  },

  async getInvitation(listId: string, invitationId: string): Promise<GetInvitation> {
    const {data} = await client.get<GetInvitationRaw>(`/lists/${listId}/invitations/${invitationId}`);
    return this.transformGetInvitationRaw(data);
  },

  async accept(listsId: string, invitationId: string): Promise<void> {
    await client.post(`/lists/${listsId}/invitations/${invitationId}/accept`).catch((e) => {
      console.error('Erro ao aceitar convite', e);
      throw e;
    });
  },

  /** Convites ainda válidos (não expirados e com usos disponíveis). Somente o dono. */
  async getActive(listId: string): Promise<ActiveInvitation[]> {
    const {data} = await client.get<ActiveInvitationsResponse>(`/lists/${listId}/invitations`);
    return data.invitations.map(raw => this.transformActiveInvitationRaw(raw));
  },

  async revoke(listId: string, token: string): Promise<void> {
    await client.delete(`/lists/${listId}/invitations/${token}`);
  },

  /** Link compartilhável do app. O share_url da API aponta para a própria API. */
  buildShareUrl(listId: string, token: string): string {
    return `${import.meta.env.VITE_BASE_URL ?? ''}/lists/${listId}/invitations/${token}`;
  },

  transformActiveInvitationRaw(raw: ActiveInvitationRaw): ActiveInvitation {
    return {
      uuid: raw.uuid,
      listId: raw.list_uuid,
      token: raw.token,
      maxUses: raw.max_uses,
      uses: raw.uses,
      createdAt: raw.created_at,
      expiresAt: raw.expires_at,
      appUrl: this.buildShareUrl(raw.list_uuid, raw.token),
    }
  },

  transformCreateInvitationRaw(raw: CreateInvitationRaw): CreateInvitation {
    return {
      uuid: raw.uuid,
      share_url: raw.share_url,
      max_uses: raw.max_uses,
      token: raw.token,
      list_uuid: raw.list_uuid,
      created_at: raw.created_at,
      expires_at: raw.expires_at
    }
  },

  transformGetInvitationRaw(raw: GetInvitationRaw): GetInvitation {
    return {
      uuid: raw.uuid,
      max_uses: raw.max_uses,
      list_title: raw.list_title,
      created_at: raw.created_at,
      expires_at: raw.expires_at,
      accept_url: raw.accept_url
    }
  }
}
