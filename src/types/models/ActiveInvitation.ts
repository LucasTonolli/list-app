export interface ActiveInvitation {
  uuid: string,
  listId: string,
  token: string,
  /** null = usos ilimitados */
  maxUses: number | null,
  uses: number,
  createdAt: string,
  expiresAt: string,
  /** Link do app (não o share_url da API). */
  appUrl: string,
}
