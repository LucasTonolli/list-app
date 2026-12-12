<script setup lang="ts">
import { computed } from 'vue'
import type { ActiveInvitation } from '@/types/models/ActiveInvitation'
import { formatRelativeTime } from '@/utils/relativeTime'

const props = defineProps<{
  invitation: ActiveInvitation
  revoking?: boolean
}>()

const emit = defineEmits<{
  (e: 'copy'): void
  (e: 'revoke'): void
}>()

const usesLabel = computed(() =>
  props.invitation.maxUses === null
    ? `${props.invitation.uses} usos (sem limite)`
    : `${props.invitation.uses}/${props.invitation.maxUses} usos`,
)
const expiresRelative = computed(() => formatRelativeTime(props.invitation.expiresAt))
const expiresAbsolute = computed(() => new Date(props.invitation.expiresAt).toLocaleString('pt-BR'))
</script>

<template>
  <li class="invitation-row" data-test="invitation-row" :data-token="invitation.token">
    <span class="icon" aria-hidden="true"><i class="ri-link"></i></span>

    <div class="info">
      <span class="uses">{{ usesLabel }}</span>
      <span class="meta" :title="expiresAbsolute">Expira {{ expiresRelative }}</span>
    </div>

    <button
      type="button"
      class="icon-btn"
      data-test="copy-invitation"
      aria-label="Copiar link do convite"
      @click="emit('copy')"
    >
      <i class="ri-file-copy-line"></i>
    </button>
    <button
      type="button"
      class="icon-btn danger"
      data-test="revoke-invitation"
      aria-label="Revogar convite"
      :disabled="revoking"
      @click="emit('revoke')"
    >
      <i class="ri-close-circle-line"></i>
    </button>
  </li>
</template>

<style scoped>
.invitation-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-sm) 0;
  border-bottom: 1px solid var(--color-border);
}

.invitation-row:last-child {
  border-bottom: none;
}

.icon {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-primary), #fff 85%);
  color: var(--color-primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.uses {
  font-weight: 500;
}

.meta {
  font-size: 0.8rem;
  color: var(--color-muted);
}
</style>
