import { onMounted, onUnmounted, ref } from 'vue'

const STORAGE_KEY = 'fab-position'
const FAB_SIZE = 56
const MARGIN = 16
const DRAG_THRESHOLD = 6
// Fallback caso a navbar ainda não esteja no DOM na primeira medição.
const FALLBACK_NAV_HEIGHT = 72

interface Position {
  x: number
  y: number
}

/** Altura da barra de navegação fixa que não pode ser coberta pelo FAB. */
function bottomReserved(): number {
  const nav = document.querySelector('.bottom-nav')
  const height = nav?.getBoundingClientRect().height ?? 0
  return (height || FALLBACK_NAV_HEIGHT) + MARGIN
}

/** Limite superior: abaixo do cabeçalho do app (que já fica abaixo da safe area). */
function topReserved(): number {
  const header = document.querySelector('[data-app-header]')
  const bottom = header?.getBoundingClientRect().bottom ?? 0
  return Math.max(bottom, 0) + MARGIN
}

function defaultPosition(): Position {
  return {
    x: window.innerWidth - FAB_SIZE - MARGIN,
    y: window.innerHeight - FAB_SIZE - bottomReserved(),
  }
}

function clamp(pos: Position): Position {
  const minY = topReserved()
  const maxX = Math.max(window.innerWidth - FAB_SIZE - MARGIN, MARGIN)
  const maxY = Math.max(window.innerHeight - FAB_SIZE - bottomReserved(), minY)

  return {
    x: Math.min(Math.max(pos.x, MARGIN), maxX),
    y: Math.min(Math.max(pos.y, minY), maxY),
  }
}

function loadPosition(): Position {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) return clamp(JSON.parse(stored))
  } catch {
    // localStorage indisponível ou valor corrompido: usa a posição padrão
  }
  return defaultPosition()
}

const position = ref<Position>(loadPosition())
const isDragging = ref(false)
/** Dimensões da viewport, reativas, para posicionar as ações do FAB. */
const viewport = ref({ width: window.innerWidth, height: window.innerHeight })

export const FAB_BUTTON_SIZE = FAB_SIZE

interface DragCallbacks {
  /** Toque/clique simples (sem arrastar). */
  onClick: () => void
  /** O arraste começou (ex.: para fechar o menu aberto). */
  onDragStart?: () => void
}

export function useFabPosition() {
  function savePosition() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(position.value))
    } catch {
      // Sem persistência disponível: a posição vale só para esta sessão.
    }
  }

  function reclamp() {
    viewport.value = { width: window.innerWidth, height: window.innerHeight }
    position.value = clamp(position.value)
  }

  onMounted(() => {
    reclamp()
    window.addEventListener('resize', reclamp)
    window.addEventListener('orientationchange', reclamp)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', reclamp)
    window.removeEventListener('orientationchange', reclamp)
  })

  function startDrag(event: PointerEvent, callbacks: DragCallbacks) {
    // Só o botão principal do mouse (ou toque/caneta) arrasta.
    if (event.button !== 0) return
    event.preventDefault()

    const target = event.currentTarget as HTMLElement | null
    try {
      target?.setPointerCapture(event.pointerId)
    } catch {
      // Sem captura (ex.: ambiente de teste): os listeners na window já cobrem o movimento.
    }

    const startX = event.clientX
    const startY = event.clientY
    const originX = position.value.x
    const originY = position.value.y
    let moved = false

    function onPointerMove(moveEvent: PointerEvent) {
      const dx = moveEvent.clientX - startX
      const dy = moveEvent.clientY - startY

      if (!moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
        moved = true
        isDragging.value = true
        callbacks.onDragStart?.()
      }

      if (moved) {
        position.value = clamp({ x: originX + dx, y: originY + dy })
      }
    }

    function cleanup() {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
    }

    function onPointerUp() {
      cleanup()
      if (moved) {
        savePosition()
        isDragging.value = false
      } else {
        callbacks.onClick()
      }
    }

    // Gesto interrompido pelo sistema (rolagem, troca de app): não conta como toque.
    function onPointerCancel() {
      cleanup()
      if (moved) {
        savePosition()
        isDragging.value = false
      }
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
  }

  return { position, isDragging, viewport, startDrag }
}
