import { ref } from 'vue'
import { invitationService } from '@/api/services/invitations'

/**
 * Incrementado sempre que um convite é criado, para que telas que mostram
 * convites ativos (ex.: membros da lista) saibam que precisam recarregar.
 */
const revision = ref(0)

async function createInvitation(listId: string, maxUses: number | null, expiresInMinutes: number) {
  const invitation = await invitationService.create(listId, maxUses, expiresInMinutes)
  revision.value++
  return {
    ...invitation,
    appUrl: invitationService.buildShareUrl(listId, invitation.token),
  }
}

export function useInvitations() {
  return {
    revision,
    createInvitation,
  }
}
