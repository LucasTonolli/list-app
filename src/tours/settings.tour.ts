import { tourStep, type TourDefinition } from './types'

export const settingsTour: TourDefinition = () => [
  tourStep(
    'profile',
    'Personalize seu perfil',
    'Defina um apelido para facilitar sua identificação nas listas compartilhadas. Você pode alterá-lo ou removê-lo a qualquer momento.',
  ),
  tourStep(
    'pair-device',
    'Use suas listas em outros aparelhos',
    'Gere um código de pareamento para acessar suas listas em outro celular ou computador, sem precisar criar uma nova identidade.',
  ),
  tourStep(
    'identity-access-info',
    'Proteja seu acesso',
    'Seu acesso está vinculado aos aparelhos conectados. Se você perder o acesso a todos eles, não será possível recuperar sua identidade.',
  ),
]
