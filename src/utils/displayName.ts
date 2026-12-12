/** Limite do apelido aceito pela API (PATCH /me e POST /identities). */
export const DISPLAY_NAME_MAX = 40

/** Remove espaços nas pontas; vazio vira null (a API trata os dois como "sem apelido"). */
export function normalizeDisplayName(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim()
  return trimmed || null
}
