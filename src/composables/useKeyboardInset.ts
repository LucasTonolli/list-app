import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Publica em `--keyboard-inset` a altura coberta pelo teclado virtual, para os bottom sheets
 * (`.sheet`) subirem junto com ele.
 *
 * No Android, a meta `interactive-widget=resizes-content` já redimensiona a página e o valor
 * fica 0. No iOS o layout não muda com o teclado; só o visualViewport encolhe.
 */
export function useKeyboardInset() {
  const viewport = typeof window !== 'undefined' ? window.visualViewport : null

  function update() {
    if (!viewport) return
    const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
    document.documentElement.style.setProperty('--keyboard-inset', `${Math.round(inset)}px`)
  }

  onMounted(() => {
    viewport?.addEventListener('resize', update)
    viewport?.addEventListener('scroll', update)
    update()
  })

  onBeforeUnmount(() => {
    viewport?.removeEventListener('resize', update)
    viewport?.removeEventListener('scroll', update)
  })
}
