/** Usuários são anônimos: usamos os primeiros caracteres do uuid como identificador. */
export function shortMemberLabel(uuid: string): string {
  return `Membro ${uuid.replace(/-/g, '').slice(0, 6)}`
}

/** Cor estável (mesma para o mesmo uuid) para o avatar do membro. */
export function memberAvatarColor(uuid: string): string {
  let hash = 0
  for (const char of uuid) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0
  }
  return `hsl(${Math.abs(hash) % 360} 65% 45%)`
}
