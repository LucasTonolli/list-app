/** Retorna a contagem com a forma correta: `pluralize(1, 'item', 'itens')` → "1 item". */
export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`
}
