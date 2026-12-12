import client, { getApiRootUrl } from "@/api/client";
import type { Identity } from "@/types/models/Identity";
import type { CurrentUser } from "@/types/models/CurrentUser";

export const identityService = {
  async create(): Promise<Identity> {
    const { data } = await client.post<Identity>("/identities");
    return data;
  },

  /** GET /api/user: fica fora do prefixo /v1. */
  async me(): Promise<CurrentUser> {
    const { data } = await client.get<CurrentUser>("/user", { baseURL: getApiRootUrl() });
    return { uuid: data.uuid };
  }
}
