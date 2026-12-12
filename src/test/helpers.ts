import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { List } from '@/types/models/List'

/** Erro no formato que o axios produz para uma resposta HTTP com status de erro. */
export function apiError(status: number, message = 'Erro da API'): AxiosError {
  const config = { headers: new AxiosHeaders() }
  const response = {
    status,
    statusText: '',
    data: { message },
    headers: {},
    config,
  } as AxiosResponse
  return new AxiosError(message, `ERR_${status}`, config, undefined, response)
}

const Stub = { template: '<div />' }

export function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'lists-index', component: Stub },
      { path: '/lists/:id', name: 'list', component: Stub },
      { path: '/lists/:id/members', name: 'list-members', component: Stub },
      { path: '/configuracoes', name: 'settings', component: Stub },
      { path: '/:pathMatch(.*)*', name: 'not-found', component: Stub },
    ],
  })
}

export function makeList(overrides: Partial<List> = {}): List {
  return {
    id: 'list-1',
    title: 'Mercado',
    role: 'owner',
    itemsCount: 0,
    sharedWith: 1,
    items: [],
    createdAt: null,
    updatedAt: null,
    ...overrides,
  }
}
