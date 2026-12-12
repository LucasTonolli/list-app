// jsdom não implementa <dialog>.showModal()/close().
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false
  }
}

import { afterEach } from 'vitest'
import { enableAutoUnmount } from '@vue/test-utils'

// Componentes montados em um teste não podem continuar reagindo a estado global no próximo.
enableAutoUnmount(afterEach)
