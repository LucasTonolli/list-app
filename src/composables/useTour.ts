import { nextTick, readonly, ref } from 'vue'
import type { Config, DriveStep, Driver } from 'driver.js'
import { useNotification } from './useNotification'
import { isTourTargetVisible, type TourDefinition } from '@/tours/types'

type DriverModule = typeof import('driver.js')

export const TOUR_START_ERROR = 'Não foi possível iniciar a ajuda. Tente novamente.'
export const TOUR_EMPTY_MESSAGE = 'Não há dicas disponíveis para esta tela no momento.'

/** Configuração comum a todos os tours: explicativos, fecháveis a qualquer momento e em português. */
const BASE_CONFIG: Config = {
  showProgress: true,
  progressText: 'Etapa {{current}} de {{total}}',
  nextBtnText: 'Próximo',
  prevBtnText: 'Anterior',
  doneBtnText: 'Concluir',
  closeBtnLabel: 'Fechar tutorial',
  showButtons: ['next', 'previous', 'close'],
  allowClose: true,
  allowKeyboardControl: true,
  // Só explica: o elemento destacado não recebe cliques (nada de abrir menus, compartilhar ou arrastar o FAB).
  disableActiveInteraction: true,
  focus: 'popover',
  // Se um elemento sumir durante o tour (ex.: re-renderização), a etapa é pulada em vez de travar.
  skipMissingElement: true,
  overlayColor: '#111827',
  overlayOpacity: 0.55,
  stagePadding: 8,
  stageRadius: 10,
  popoverOffset: 12,
  smoothScroll: true,
  popoverClass: 'app-tour-popover',
}

let loader: Promise<DriverModule> | null = null
let instance: Driver | null = null
/** Incrementado a cada início/parada: um import que termina depois de uma navegação é descartado. */
let generation = 0

const isLoading = ref(false)
const isActive = ref(false)

/** Carrega a biblioteca e os estilos uma única vez, só quando alguém pede ajuda. */
function loadDriver(): Promise<DriverModule> {
  loader ??= Promise.all([
    import('driver.js'),
    import('driver.js/dist/driver.css'),
    import('@/assets/styles/driver.css'),
  ])
    .then(([module]) => module)
    .catch((error) => {
      loader = null // permite nova tentativa (ex.: estava offline)
      throw error
    })
  return loader
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function applicableSteps(build: TourDefinition): DriveStep[] {
  return build().filter((step) => typeof step.element !== 'string' || isTourTargetVisible(step.element))
}

function restoreFocus(element: HTMLElement | undefined) {
  if (!element) return
  // Depois que o overlay saiu e o botão voltou a ficar habilitado.
  nextTick(() => {
    if (element.isConnected) element.focus()
  })
}

/** Encerra o tour ativo (ou cancela um que ainda esteja carregando). */
function stopTour(): void {
  generation++
  isLoading.value = false
  const current = instance
  instance = null
  isActive.value = false
  if (current?.isActive()) current.destroy()
}

interface StartOptions {
  /** Recebe o foco de volta quando o tour termina (normalmente o botão de ajuda). */
  returnFocus?: HTMLElement
}

async function startTour(build: TourDefinition, options: StartOptions = {}): Promise<void> {
  if (isLoading.value || isActive.value) return

  const { showNotification } = useNotification()
  const run = ++generation
  isLoading.value = true

  try {
    const { driver } = await loadDriver()
    await nextTick()
    if (run !== generation) return

    const steps = applicableSteps(build)
    if (steps.length === 0) {
      showNotification(TOUR_EMPTY_MESSAGE, 'info')
      return
    }

    const tour = driver({
      ...BASE_CONFIG,
      animate: !prefersReducedMotion(),
      steps,
      onDestroyed: () => {
        if (instance !== tour) return
        instance = null
        isActive.value = false
        restoreFocus(options.returnFocus)
      },
    })
    instance = tour
    isActive.value = true
    tour.drive()
  } catch (error) {
    console.error('Erro ao iniciar o tour de ajuda', error)
    if (run === generation) {
      stopTour()
      showNotification(TOUR_START_ERROR, 'error')
    }
  } finally {
    if (run === generation) isLoading.value = false
  }
}

export function useTour() {
  return {
    isLoading: readonly(isLoading),
    isActive: readonly(isActive),
    startTour,
    stopTour,
  }
}
