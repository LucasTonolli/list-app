import { tourStep, type TourDefinition } from './types'

interface ListTourContext {
  /** Convites são exclusivos do dono da lista. */
  canShare: boolean
}

export function buildListTour({ canShare }: ListTourContext): TourDefinition {
  return () => [
    tourStep(
      'list-selector',
      'Alterne entre suas listas',
      'Toque no nome da lista para acessar rapidamente suas outras listas, sem precisar voltar à página inicial.',
    ),
    tourStep(
      'add-items',
      'Adicione itens rapidamente',
      'Utilize este botão para adicionar um item individualmente ou vários itens de uma só vez.',
    ),
    tourStep(
      'add-items',
      'Personalize a posição do botão',
      'Pressione e segure o botão de adicionar para movê-lo para uma posição mais confortável na tela.',
    ),
    ...(canShare
      ? [
          tourStep(
            'share-list',
            'Compartilhe sua lista',
            'Compartilhe esta lista com outras pessoas para organizar compras, tarefas e atividades em conjunto.',
          ),
        ]
      : []),
    tourStep(
      'list-actions',
      'Reaproveite suas listas',
      'No menu de ações, você pode desmarcar todos os itens concluídos para reutilizar a lista ou remover os itens que já foram finalizados.',
    ),
  ]
}
