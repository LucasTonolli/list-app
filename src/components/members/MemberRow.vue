<script setup lang="ts">
import { computed } from 'vue'
import type { Member } from '@/types/models/Member'
import { displayNameInitials, memberAvatarColor, memberLabel } from '@/utils/memberIdentity'

const props = defineProps<{
  member: Member
  isCurrentUser: boolean
  canRemove: boolean
  removing?: boolean
}>()

const emit = defineEmits<{
  (e: 'remove'): void
}>()

// Sem apelido, o uuid curto é o fallback. A cor do avatar vem do uuid, então dois membros
// com o mesmo apelido continuam visualmente distintos.
const label = computed(() => memberLabel(props.member))
const initials = computed(() =>
  props.member.displayName
    ? displayNameInitials(props.member.displayName)
    : props.member.id.slice(0, 2).toUpperCase(),
)
const avatarColor = computed(() => memberAvatarColor(props.member.id))
const joinedLabel = computed(() =>
  props.member.joinedAt ? new Date(props.member.joinedAt).toLocaleDateString('pt-BR') : null,
)
</script>

<template>
  <li class="member-row" data-test="member-row" :data-member-id="member.id">
    <span class="avatar" :style="{ background: avatarColor }" aria-hidden="true">{{ initials }}</span>

    <div class="info">
      <span class="name">
        {{ label }}
        <span v-if="isCurrentUser" class="tag you">Você</span>
      </span>
      <span class="meta">
        <span v-if="member.isOwner" class="tag owner"><i class="ri-vip-crown-line"></i> Dono</span>
        <span v-else class="tag">Editor</span>
        <span v-if="joinedLabel"> · Entrou em {{ joinedLabel }}</span>
      </span>
    </div>

    <button
      v-if="canRemove"
      type="button"
      class="btn ghost remove"
      data-test="remove-member"
      :disabled="removing"
      :aria-label="`Remover ${label}`"
      @click="emit('remove')"
    >
      Remover
    </button>
  </li>
</template>

<style scoped>
.member-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  padding: var(--space-sm) 0;
  border-bottom: 1px solid var(--color-border);
}

.member-row:last-child {
  border-bottom: none;
}

.avatar {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: #fff;
  font-weight: 600;
  font-size: 0.85rem;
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

.name {
  font-weight: 500;
  min-width: 0;
  overflow-wrap: anywhere;
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}

.meta {
  font-size: 0.8rem;
  color: var(--color-muted);
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 0.75rem;
  font-weight: 500;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--color-border);
  color: var(--color-muted);
}

.tag.owner {
  background: color-mix(in srgb, var(--color-primary), #fff 85%);
  color: var(--color-primary-dark);
}

.tag.you {
  background: color-mix(in srgb, var(--color-success), #fff 80%);
  color: #15803d;
}

.remove {
  color: var(--color-danger);
}
</style>
