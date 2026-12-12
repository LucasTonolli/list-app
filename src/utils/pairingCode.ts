/** Tamanho do código de pareamento, sem o hífen de apresentação. */
export const PAIRING_CODE_LENGTH = 8

/** Alfabeto do código: sem 0, O, 1 e I, que se confundem na leitura. */
const VALID_CODE = /^[A-HJ-NP-Z2-9]{8}$/
const EXCLUDED_CHARS = /[01OI]/

/** Maiúsculas, sem espaços/hífens/outros símbolos, no máximo 8 caracteres. */
export function normalizePairingCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, PAIRING_CODE_LENGTH)
}

/** Apresentação XXXX-XXXX (aceita códigos incompletos durante a digitação). */
export function formatPairingCode(value: string): string {
  const code = normalizePairingCode(value)
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

export function isValidPairingCode(value: string): boolean {
  return VALID_CODE.test(normalizePairingCode(value))
}

export function hasExcludedPairingChars(value: string): boolean {
  return EXCLUDED_CHARS.test(normalizePairingCode(value))
}
