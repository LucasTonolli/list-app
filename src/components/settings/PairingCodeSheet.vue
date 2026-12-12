<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { identityService } from '@/api/services/identity'
import { NETWORK_ERROR_MESSAGE, getApiErrorMessage, isNetworkError } from '@/api/client'
import { useNotification } from '@/composables/useNotification'
import { formatPairingCode } from '@/utils/pairingCode'
import ConfirmDialog from '@/components/dialogs/ConfirmDialog.vue'

/** Validade informada pelo contrato; usada só como teto se o relógio do aparelho divergir. */
const MAX_VALIDITY_MS = 5 * 60 * 1000

const { showNotification } = useNotification()

const dialog = ref<HTMLDialogElement | null>(null)
const confirmDialog = ref<InstanceType<typeof ConfirmDialog> | null>(null)

const code = ref<string | null>(null)
/** Prazo no relógio local, derivado de expires_at no momento em que o código chegou. */
const deadline = ref<number | null>(null)
const now = ref(Date.now())
const generating = ref(false)
const error = ref<string | null>(null)

let ticker: number | undefined

const remainingMs = computed(() =>
  deadline.value === null ? 0 : Math.max(0, deadline.value - now.value),
)
const isExpired = computed(() => code.value !== null && remainingMs.value === 0)
const isActive = computed(() => code.value !== null && !isExpired.value)

const formattedCode = computed(() => (code.value ? formatPairingCode(code.value) : ''))
/** Lido caractere a caractere por leitores de tela ("K 7 M Q, 2 X P A"). */
const spokenCode = computed(() => {
  if (!code.value) return ''
  const chars = Array.from(code.value)
  return `${chars.slice(0, 4).join(' ')}, ${chars.slice(4).join(' ')}`
})

const countdown = computed(() => {
  const totalSeconds = Math.ceil(remainingMs.value / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
})

/**
 * Converte expires_at em um prazo local. Se o relógio do aparelho estiver adiantado/atrasado
 * a ponto de o código parecer já vencido ou durar mais que o contrato, usa a validade máxima.
 * O servidor continua sendo a autoridade: o outro aparelho recebe 422 se o código não valer.
 */
function toLocalDeadline(expiresAt: string): number {
  const receivedAt = Date.now()
  const ttl = new Date(expiresAt).getTime() - receivedAt
  const safeTtl = Number.isFinite(ttl) && ttl > 0 && ttl <= MAX_VALIDITY_MS ? ttl : MAX_VALIDITY_MS
  return receivedAt + safeTtl
}

function tick() {
  now.value = Date.now()
  if (deadline.value !== null && now.value >= deadline.value) stopTicker()
}

function startTicker() {
  stopTicker()
  tick()
  ticker = window.setInterval(tick, 1000)
}

function stopTicker() {
  if (ticker !== undefined) window.clearInterval(ticker)
  ticker = undefined
}

/** Timers são suspensos em segundo plano: ao voltar, recalcula na hora. */
function onVisibilityChange() {
  if (document.visibilityState === 'visible' && code.value) tick()
}

function open() {
  error.value = null
  dialog.value?.showModal()
  document.addEventListener('visibilitychange', onVisibilityChange)
}

function close() {
  if (generating.value) return
  dialog.value?.close()
}

/** O código não fica guardado: ao fechar, some junto com o timer. */
function onClosed() {
  stopTicker()
  document.removeEventListener('visibilitychange', onVisibilityChange)
  code.value = null
  deadline.value = null
  error.value = null
}

function onCancel(event: Event) {
  if (generating.value) event.preventDefault()
}

async function generate() {
  if (generating.value) return

  // Só um código vale por vez: avisar antes de invalidar um que ainda está no prazo.
  if (isActive.value) {
    const confirmed = await confirmDialog.value?.ask({
      title: 'Gerar novo código?',
      message: 'O código atual deixará de funcionar imediatamente.',
      confirmLabel: 'Gerar novo código',
      danger: false,
    })
    if (!confirmed) return
  }

  generating.value = true
  error.value = null
  try {
    const pairing = await identityService.createPairingCode()
    code.value = pairing.code
    deadline.value = toLocalDeadline(pairing.expiresAt)
    startTicker()
  } catch (e) {
    error.value = isNetworkError(e)
      ? NETWORK_ERROR_MESSAGE
      : `Não foi possível gerar o código: ${getApiErrorMessage(e)}`
  } finally {
    generating.value = false
  }
}

async function copyCode() {
  if (!code.value || isExpired.value) return
  try {
    await navigator.clipboard.writeText(formattedCode.value)
    showNotification('Código copiado', 'success')
  } catch {
    showNotification('Não foi possível copiar o código', 'error')
  }
}

onBeforeUnmount(() => {
  stopTicker()
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

defineExpose({ open, close })
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="pairing-title"
    aria-describedby="pairing-desc"
    @cancel="onCancel"
    @close="onClosed"
  >
    <div class="sheet" :aria-busy="generating">
      <header class="sheet-header">
        <h2 id="pairing-title">Conectar outro aparelho</h2>
        <button
          type="button"
          class="icon-btn close-btn"
          aria-label="Fechar"
          :disabled="generating"
          @click="close"
        >
          <i class="ri-close-line" aria-hidden="true"></i>
        </button>
      </header>

      <p id="pairing-desc" class="description">
        Gere um código temporário e informe-o no aparelho que deseja conectar às suas listas.
      </p>

      <!-- CÓDIGO GERADO (ativo ou expirado) -->
      <div v-if="code" class="code-panel" :class="{ expired: isExpired }" data-test="pairing-panel">
        <p class="code" :aria-label="`Código: ${spokenCode}`" data-test="pairing-code">
          {{ formattedCode }}
        </p>

        <p
          v-if="isActive"
          class="countdown"
          role="timer"
          aria-live="off"
          data-test="pairing-countdown"
        >
          <i class="ri-time-line" aria-hidden="true"></i>
          Expira em {{ countdown }}
        </p>
        <!-- Região sempre presente para o leitor de tela anunciar a expiração. -->
        <p class="expired-status" aria-live="polite" data-test="pairing-expired">
          <template v-if="isExpired">
            <i class="ri-error-warning-line" aria-hidden="true"></i>
            Código expirado
          </template>
        </p>
      </div>

      <!-- ESTADO INICIAL -->
      <p v-else class="info" data-test="pairing-info">
        <i class="ri-information-line" aria-hidden="true"></i>
        O código é válido por 5 minutos e pode ser utilizado apenas uma vez.
      </p>

      <ol v-if="isActive" class="steps">
        <li>No outro aparelho, abra o aplicativo e toque em <strong>Já utilizo o app</strong>.</li>
        <li>Digite este código e toque em <strong>Conectar aparelho</strong>.</li>
      </ol>

      <p v-if="error" class="field-error generate-error" role="alert" data-test="pairing-error">
        <i class="ri-error-warning-line" aria-hidden="true"></i>
        {{ error }}
      </p>

      <div class="actions">
        <template v-if="isActive">
          <button type="button" class="btn primary" data-test="pairing-copy" @click="copyCode">
            <i class="ri-file-copy-line" aria-hidden="true"></i>
            Copiar código
          </button>
          <button
            type="button"
            class="btn outline"
            :disabled="generating"
            aria-describedby="pairing-regenerate-hint"
            data-test="pairing-regenerate"
            @click="generate"
          >
            <i v-if="generating" class="ri-loader-4-line spin" aria-hidden="true"></i>
            {{ generating ? 'Gerando...' : 'Gerar novo código' }}
          </button>
          <p id="pairing-regenerate-hint" class="regenerate-hint">
            Gerar um novo código invalida o anterior.
          </p>
        </template>

        <button
          v-else
          type="button"
          class="btn primary"
          :disabled="generating"
          data-test="pairing-generate"
          @click="generate"
        >
          <i v-if="generating" class="ri-loader-4-line spin" aria-hidden="true"></i>
          <template v-if="generating">Gerando...</template>
          <template v-else>{{ code ? 'Gerar novo código' : 'Gerar código' }}</template>
        </button>
      </div>
    </div>

    <ConfirmDialog ref="confirmDialog" />
  </dialog>
</template>

<style scoped>
.sheet-header {
  margin-bottom: var(--space-xs);
}

.close-btn {
  width: var(--control-height);
  height: var(--control-height);
  margin-right: calc(var(--space-xs) * -1);
}

.description {
  color: var(--color-muted);
  font-size: 0.9rem;
  margin-bottom: var(--space-md);
}

.info {
  display: flex;
  gap: var(--space-xs);
  padding: var(--space-sm);
  margin-bottom: var(--space-md);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  font-size: 0.875rem;
  color: var(--color-text);
}

.info i {
  color: var(--color-primary-dark);
  line-height: 1.4;
}

.code-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: var(--space-md);
  margin-bottom: var(--space-md);
  border: 1px solid color-mix(in srgb, var(--color-primary), #fff 70%);
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--color-primary), #fff 94%);
}

/* Monoespaçada + espaçamento: facilita distinguir os caracteres ao ditar ou digitar. */
.code {
  font-family: ui-monospace, 'SF Mono', 'Cascadia Mono', 'Roboto Mono', Menlo, Consolas, monospace;
  font-size: 2rem;
  font-weight: 600;
  letter-spacing: 0.15em;
  line-height: 1.2;
  color: var(--color-text);
  user-select: all;
}

.countdown {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.875rem;
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
}

.expired-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #b45309;
}

.expired-status:empty {
  display: none;
}

.code-panel.expired {
  border-color: var(--color-border);
  background: var(--color-surface);
}

.code-panel.expired .code {
  color: var(--color-muted);
  text-decoration: line-through;
  user-select: none;
}

.steps {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-left: 1.25rem;
  margin-bottom: var(--space-md);
  font-size: 0.875rem;
}

.steps strong {
  font-weight: 600;
}

.generate-error {
  margin-bottom: var(--space-sm);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.actions .btn {
  width: 100%;
  min-height: var(--control-height);
}

.regenerate-hint {
  font-size: 0.8rem;
  color: var(--color-muted);
  text-align: center;
}
</style>
