const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 60 * 60 * 24 * 365],
  ['month', 60 * 60 * 24 * 30],
  ['week', 60 * 60 * 24 * 7],
  ['day', 60 * 60 * 24],
  ['hour', 60 * 60],
  ['minute', 60],
]

const formatter = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })

/** Ex.: "em 3 horas", "amanhã", "há 5 minutos". */
export function formatRelativeTime(date: string | Date, now: Date = new Date()): string {
  const target = typeof date === 'string' ? new Date(date) : date
  const diffSeconds = (target.getTime() - now.getTime()) / 1000

  for (const [unit, seconds] of UNITS) {
    if (Math.abs(diffSeconds) >= seconds) {
      return formatter.format(Math.round(diffSeconds / seconds), unit)
    }
  }
  return formatter.format(Math.round(diffSeconds), 'second')
}
