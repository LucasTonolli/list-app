export interface ActiveInvitationRaw {
  uuid: string,
  max_uses: number | null,
  uses: number,
  created_at: string,
  expires_at: string,
  list_uuid: string,
  token: string,
  share_url: string,
}
