/**
 * Divide o texto digitado ou colado em nomes de itens: separa por vírgula e quebra de linha,
 * remove espaços nas extremidades e descarta vazios. Duplicados são mantidos (a API não exige
 * unicidade).
 */
export function parseItemNames(text: string): string[] {
  return text
    .split(/[,\n\r]+/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0)
}
