<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useNotification } from '@/composables/useNotification'
import { displayNameInitials } from '@/utils/memberIdentity'
import EditDisplayNameSheet from '@/components/settings/EditDisplayNameSheet.vue'
import PairingCodeSheet from '@/components/settings/PairingCodeSheet.vue'
import HelpButton from '@/components/help/HelpButton.vue'
import { settingsTour } from '@/tours/settings.tour'

const { updateDisplayName } = useAuth()
const { currentUser } = useCurrentUser()
const { showNotification } = useNotification()

const editSheet = ref<InstanceType<typeof EditDisplayNameSheet> | null>(null)
const pairingSheet = ref<InstanceType<typeof PairingCodeSheet> | null>(null)

const displayName = computed(() => currentUser.value?.displayName ?? null)
const initials = computed(() => (displayName.value ? displayNameInitials(displayName.value) : ''))

async function saveDisplayName(next: string | null) {
  await updateDisplayName(next)
  showNotification(next ? 'Apelido atualizado com sucesso' : 'Apelido removido com sucesso', 'success')
}
</script>

<template>
  <section class="settings-page">
    <header class="page-header">
      <h1>Configurações</h1>
      <HelpButton :tour="settingsTour" label="Ajuda sobre as configurações" />
    </header>

    <!-- PERFIL -->
    <section class="card block" aria-labelledby="profile-title" data-tour="profile">
      <h2 id="profile-title">Seu perfil</h2>

      <div class="profile">
        <span class="avatar" aria-hidden="true">
          <template v-if="initials">{{ initials }}</template>
          <i v-else class="ri-user-3-line"></i>
        </span>
        <div class="profile-info">
          <p class="profile-name" :class="{ muted: !displayName }" data-test="profile-name">
            {{ displayName ?? 'Sem apelido' }}
          </p>
          <p class="profile-desc">Seu apelido é exibido nas listas compartilhadas.</p>
        </div>
      </div>

      <button
        type="button"
        class="btn outline edit-btn"
        data-test="edit-display-name"
        @click="editSheet?.open(displayName)"
      >
        <i class="ri-pencil-line" aria-hidden="true"></i>
        Editar apelido
      </button>
    </section>

    <!-- APARELHOS -->
    <section class="card block" aria-labelledby="devices-title">
      <h2 id="devices-title">Aparelhos</h2>

      <button
        type="button"
        class="nav-row"
        data-test="open-pairing"
        data-tour="pair-device"
        aria-haspopup="dialog"
        @click="pairingSheet?.open()"
      >
        <span class="nav-row-icon" aria-hidden="true">
          <i class="ri-smartphone-line"></i>
        </span>
        <span class="nav-row-text">
          <span class="nav-row-title">Conectar outro aparelho</span>
          <span class="nav-row-desc">Acesse suas listas em outro celular ou computador</span>
        </span>
        <i class="ri-arrow-right-s-line nav-row-chevron" aria-hidden="true"></i>
      </button>
    </section>

    <p class="hint" data-tour="identity-access-info">
      <i class="ri-information-line" aria-hidden="true"></i>
      <span>
        Seu acesso está vinculado aos aparelhos conectados. Conecte outro aparelho para manter o
        acesso às suas listas caso perca este dispositivo.
      </span>
    </p>

    <EditDisplayNameSheet ref="editSheet" :on-save="saveDisplayName" />
    <PairingCodeSheet ref="pairingSheet" />
  </section>
</template>

<style scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  margin-right: calc(var(--space-xs) * -1);
}

.page-header h1 {
  font-size: 1.25rem;
  line-height: 1.3;
}

.block {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.block h2 {
  font-size: 1rem;
}

.profile {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.avatar {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--color-primary), #fff 88%);
  color: var(--color-primary-dark);
  font-weight: 600;
  font-size: 1rem;
}

.avatar i {
  font-size: 1.4rem;
}

.profile-info {
  min-width: 0;
}

.profile-name {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.profile-name.muted {
  font-weight: 500;
  color: var(--color-muted);
}

.profile-desc {
  font-size: 0.85rem;
  color: var(--color-muted);
}

.edit-btn {
  align-self: flex-start;
  min-height: 44px;
}

.nav-row {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  min-height: 56px;
  padding: var(--space-xs);
  margin: calc(var(--space-xs) * -1);
  width: calc(100% + var(--space-xs) * 2);
  border-radius: var(--radius-md);
  text-align: left;
  color: var(--color-text);
  transition: background-color 0.15s ease;
}

.nav-row:hover,
.nav-row:active {
  background: var(--color-surface);
}

.nav-row-icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-primary-dark);
  font-size: 1.25rem;
}

.nav-row-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.nav-row-title {
  font-weight: 500;
}

.nav-row-desc {
  font-size: 0.85rem;
  color: var(--color-muted);
}

.nav-row-chevron {
  flex-shrink: 0;
  font-size: 1.25rem;
  color: var(--color-muted);
}

.hint {
  display: flex;
  gap: var(--space-xs);
  padding: 0 var(--space-xs);
  font-size: 0.8rem;
  color: var(--color-muted);
}

.hint i {
  line-height: 1.5;
}
</style>
