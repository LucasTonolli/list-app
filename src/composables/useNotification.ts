import { readonly, ref } from 'vue';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: number;
  message: string;
  type: NotificationType;
}

/** Tempo de leitura por variante (ms). Erros e avisos costumam ter textos mais longos. */
const DURATION: Record<NotificationType, number> = {
  success: 4000,
  info: 4000,
  warning: 6000,
  error: 7000,
};

/** Acima disso a mais antiga sai, para a pilha não cobrir a tela. */
const MAX_VISIBLE = 3;

interface Timer {
  handle: number | undefined;
  remaining: number;
  startedAt: number;
}

const toasts = ref<Toast[]>([]);
const timers = new Map<number, Timer>();
let nextId = 1;

function startTimer(id: number, duration: number) {
  const timer: Timer = { handle: undefined, remaining: duration, startedAt: Date.now() };
  timer.handle = window.setTimeout(() => dismissNotification(id), duration);
  timers.set(id, timer);
}

function clearTimer(id: number) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer.handle);
  timers.delete(id);
}

function dismissNotification(id: number) {
  clearTimer(id);
  toasts.value = toasts.value.filter((toast) => toast.id !== id);
}

const showNotification = (message: string, type: NotificationType = 'success') => {
  // A mesma mensagem repetida (ex.: vários cliques) reinicia o tempo em vez de empilhar.
  const duplicate = toasts.value.find((toast) => toast.message === message && toast.type === type);
  if (duplicate) {
    clearTimer(duplicate.id);
    startTimer(duplicate.id, DURATION[type]);
    return;
  }

  const id = nextId++;
  toasts.value = [...toasts.value, { id, message, type }];
  startTimer(id, DURATION[type]);

  while (toasts.value.length > MAX_VISIBLE) {
    dismissNotification(toasts.value[0]!.id);
  }
};

/** Pausa enquanto o usuário lê (hover/foco), para o toast não sumir no meio da leitura. */
function pauseNotification(id: number) {
  const timer = timers.get(id);
  if (!timer || timer.handle === undefined) return;
  clearTimeout(timer.handle);
  timer.handle = undefined;
  timer.remaining -= Date.now() - timer.startedAt;
}

function resumeNotification(id: number) {
  const timer = timers.get(id);
  if (!timer || timer.handle !== undefined) return;
  timer.startedAt = Date.now();
  timer.handle = window.setTimeout(() => dismissNotification(id), Math.max(timer.remaining, 1000));
}

function clearNotifications() {
  timers.forEach((timer) => clearTimeout(timer.handle));
  timers.clear();
  toasts.value = [];
}

export function useNotification() {
  return {
    toasts: readonly(toasts),
    showNotification,
    dismissNotification,
    pauseNotification,
    resumeNotification,
    clearNotifications,
  };
}
