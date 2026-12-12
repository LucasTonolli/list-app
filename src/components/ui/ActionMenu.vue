<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, useId } from 'vue'

export interface ActionMenuItem {
  key: string
  label: string
  /** Classe do Remix Icon, ex.: 'ri-pencil-line'. */
  icon: string
  danger?: boolean
  /** Visível e focável, mas não selecionável (ex.: nada a fazer no momento). */
  disabled?: boolean
  /** Texto secundário abaixo do rótulo (ex.: quantidade afetada). */
  hint?: string
}

const props = defineProps<{
  items: ActionMenuItem[]
  /** Rótulo acessível do botão que abre o menu. */
  label: string
}>()

const emit = defineEmits<{
  (e: 'select', key: string): void
}>()

const MENU_GAP = 4
/** Distância mínima entre o menu e as bordas da tela. */
const VIEWPORT_MARGIN = 8
const menuId = useId()

const isOpen = ref(false)
const trigger = ref<HTMLButtonElement | null>(null)
const menu = ref<HTMLUListElement | null>(null)
const menuStyle = ref<Record<string, string>>({})

function menuItems(): HTMLButtonElement[] {
  return Array.from(menu.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
}

function focusItem(index: number) {
  const items = menuItems()
  if (items.length === 0) return
  items[(index + items.length) % items.length]?.focus()
}

// position: fixed para escapar do overflow do container (ex.: lista rolável do bottom sheet).
function updatePosition() {
  const rect = trigger.value?.getBoundingClientRect()
  if (!rect) return
  const menuWidth = menu.value?.offsetWidth ?? 0
  // Alinha pela direita do botão, mas sem deixar o menu sair pela esquerda da tela.
  const maxRight = window.innerWidth - menuWidth - VIEWPORT_MARGIN
  const right = `${Math.max(VIEWPORT_MARGIN, Math.min(window.innerWidth - rect.right, maxRight))}px`
  const menuHeight = menu.value?.offsetHeight ?? 0
  const fitsBelow = rect.bottom + MENU_GAP + menuHeight <= window.innerHeight
  menuStyle.value = fitsBelow
    ? { top: `${rect.bottom + MENU_GAP}px`, right }
    : { bottom: `${window.innerHeight - rect.top + MENU_GAP}px`, right }
}

async function open(focusIndex = 0) {
  isOpen.value = true
  document.addEventListener('pointerdown', onOutsidePointer, true)
  window.addEventListener('scroll', closeQuietly, true)
  window.addEventListener('resize', closeQuietly)
  await nextTick()
  updatePosition()
  focusItem(focusIndex)
}

function close(options: { restoreFocus?: boolean } = {}) {
  if (!isOpen.value) return
  isOpen.value = false
  removeListeners()
  if (options.restoreFocus) trigger.value?.focus()
}

function closeQuietly() {
  close()
}

function removeListeners() {
  document.removeEventListener('pointerdown', onOutsidePointer, true)
  window.removeEventListener('scroll', closeQuietly, true)
  window.removeEventListener('resize', closeQuietly)
}

function onOutsidePointer(event: PointerEvent) {
  const target = event.target as Node
  if (menu.value?.contains(target) || trigger.value?.contains(target)) return
  close()
}

function toggle() {
  if (isOpen.value) close()
  else open()
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    open(0)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    open(-1)
  }
}

function onMenuKeydown(event: KeyboardEvent) {
  const items = menuItems()
  const current = items.indexOf(document.activeElement as HTMLButtonElement)

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      focusItem(current + 1)
      break
    case 'ArrowUp':
      event.preventDefault()
      focusItem(current - 1)
      break
    case 'Home':
      event.preventDefault()
      focusItem(0)
      break
    case 'End':
      event.preventDefault()
      focusItem(-1)
      break
    case 'Escape':
      // Impede que o Esc feche também o <dialog> que contém o menu.
      event.preventDefault()
      event.stopPropagation()
      close({ restoreFocus: true })
      break
    case 'Tab':
      close()
      break
  }
}

function select(item: ActionMenuItem) {
  if (item.disabled) return
  close({ restoreFocus: true })
  emit('select', item.key)
}

onBeforeUnmount(removeListeners)

defineExpose({ close })
</script>

<template>
  <div class="action-menu">
    <button
      ref="trigger"
      type="button"
      class="icon-btn trigger"
      aria-haspopup="menu"
      :aria-expanded="isOpen"
      :aria-controls="isOpen ? menuId : undefined"
      :aria-label="props.label"
      data-test="action-menu-trigger"
      @click.stop="toggle"
      @keydown="onTriggerKeydown"
    >
      <i class="ri-more-2-fill" aria-hidden="true"></i>
    </button>

    <ul
      v-if="isOpen"
      :id="menuId"
      ref="menu"
      class="menu"
      role="menu"
      :aria-label="props.label"
      :style="menuStyle"
      @keydown="onMenuKeydown"
    >
      <li v-for="item in items" :key="item.key" role="none">
        <button
          type="button"
          role="menuitem"
          class="menu-item"
          :class="{ danger: item.danger }"
          :aria-disabled="item.disabled ? 'true' : undefined"
          :data-test="`action-${item.key}`"
          @click.stop="select(item)"
        >
          <i :class="item.icon" aria-hidden="true"></i>
          <span class="menu-text">
            <span>{{ item.label }}</span>
            <span v-if="item.hint" class="menu-hint">{{ item.hint }}</span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.action-menu {
  flex-shrink: 0;
}

.trigger {
  width: 44px;
  height: 44px;
  color: var(--color-muted);
}

.trigger:hover,
.trigger[aria-expanded='true'] {
  background: var(--color-surface);
  color: var(--color-text);
}

.menu {
  position: fixed;
  z-index: 110;
  min-width: 180px;
  max-width: calc(100vw - 16px);
  padding: 4px;
  list-style: none;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.menu-item {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  min-height: 44px;
  padding: 0 var(--space-sm);
  border-radius: var(--radius-sm);
  font-size: 0.95rem;
  text-align: left;
  color: var(--color-text);
}

.menu-item i {
  font-size: 1.1rem;
}

.menu-text {
  display: flex;
  flex-direction: column;
  padding: 6px 0;
  line-height: 1.3;
}

.menu-hint {
  font-size: 0.8rem;
  color: var(--color-muted);
}

.menu-item[aria-disabled='true'] {
  cursor: not-allowed;
  color: var(--color-muted);
}

.menu-item.danger[aria-disabled='true'] {
  color: color-mix(in srgb, #dc2626, #fff 35%);
}

.menu-item:hover,
.menu-item:focus-visible {
  background: var(--color-surface);
}

.menu-item:focus-visible {
  outline: none;
}

.menu-item.danger {
  /* Tom do .btn.danger: --color-danger puro não atinge 4.5:1 sobre branco. */
  color: #dc2626;
}

.menu-item.danger:not([aria-disabled='true']):hover,
.menu-item.danger:not([aria-disabled='true']):focus-visible {
  background: color-mix(in srgb, var(--color-danger), #fff 94%);
}
</style>
