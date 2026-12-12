import client, { getApiRootUrl } from "@/api/client";
import type { Identity } from "@/types/models/Identity";
import type { CurrentUser } from "@/types/models/CurrentUser";
import type { PairingCode } from "@/types/models/PairingCode";
import type { UserRaw } from "@/types/dtos/identity/UserRaw";
import type { UpdateMeResponse } from "@/types/dtos/identity/UpdateMeResponse";
import type { PairingCodeResponse } from "@/types/dtos/identity/PairingCodeResponse";

function transformUser(raw: UserRaw): CurrentUser {
  return { uuid: raw.uuid, displayName: raw.display_name ?? null };
}

export const identityService = {
  /** Sem apelido, `display_name` é omitido do body. */
  async create(displayName?: string): Promise<Identity> {
    const body = displayName ? { display_name: displayName } : {};
    const { data } = await client.post<Identity>("/identities", body);
    return data;
  },

  /** GET /api/user: fica fora do prefixo /v1. */
  async me(): Promise<CurrentUser> {
    const { data } = await client.get<UserRaw>("/user", { baseURL: getApiRootUrl() });
    return transformUser(data);
  },

  /** `null` remove o apelido; a propriedade é sempre enviada. */
  async updateMe(displayName: string | null): Promise<CurrentUser> {
    const { data } = await client.patch<UpdateMeResponse>("/me", { display_name: displayName });
    return transformUser(data.user);
  },

  /** Gera um código novo; o anterior deixa de valer. */
  async createPairingCode(): Promise<PairingCode> {
    const { data } = await client.post<PairingCodeResponse>("/identities/pairing-codes");
    return { code: data.pairing_code.code, expiresAt: data.pairing_code.expires_at };
  },

  async pair(code: string): Promise<Identity> {
    const { data } = await client.post<Identity>("/identities/pair", { code });
    return data;
  },
}
