import { tourStep, type TourDefinition } from './types'

export const homeTour: TourDefinition = () => [
  tourStep(
    'create-list',
    'Organize seu dia',
    'Crie listas para organizar compras, tarefas, ideias e outras atividades do cotidiano.',
  ),
  tourStep(
    'list-filters',
    'Encontre suas listas',
    'Utilize os filtros para visualizar todas as listas, as listas criadas por você ou aquelas compartilhadas com você.',
  ),
]
