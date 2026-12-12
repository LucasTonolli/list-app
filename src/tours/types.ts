import type { DriveStep } from 'driver.js'

/**
 * Monta as etapas de um tour no momento em que ele é iniciado, para refletir o estado atual
 * da interface (permissões, elementos visíveis). Textos são sempre fixos da aplicação:
 * o Driver.js insere `description` como HTML, então nunca entra conteúdo do usuário aqui.
 */
export type TourDefinition = () => DriveStep[]

/** Seletor semântico de um elemento destacável: `[data-tour="nome"]`. */
export function tourTarget(name: string): string {
  return `[data-tour="${name}"]`
}

export function tourStep(name: string, title: string, description: string): DriveStep {
  return { element: tourTarget(name), popover: { title, description } }
}

/** O elemento existe e está renderizado (não está oculto por display: none ou `hidden`). */
export function isTourTargetVisible(selector: string): boolean {
  const element = document.querySelector<HTMLElement>(selector)
  return !!element && !element.closest('[hidden]') && element.getClientRects().length > 0
}
