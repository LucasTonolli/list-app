/** Usuários são anônimos: usamos os primeiros caracteres do uuid como identificador. */
export function shortMemberLabel(uuid: string): string {
  return `Membro ${uuid.replace(/-/g, '').slice(0, 6)}`
}

/** Nome exibido do membro: o apelido, ou o identificador curto quando não há apelido. */
export function memberLabel(member: { id: string; displayName: string | null }): string {
  return member.displayName || shortMemberLabel(member.id)
}

/** Cor estável (mesma para o mesmo uuid) para o avatar do membro. */
export function memberAvatarColor(uuid: string): string {
  let hash = 0
  for (const char of uuid) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0
  }
  return `hsl(${Math.abs(hash) % 360} 65% 45%)`
}

/** Até duas iniciais do apelido ("Ana Clara" → "AC", "Pai" → "P"). */
export function displayNameInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase()
}
