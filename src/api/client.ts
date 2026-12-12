import axios, { AxiosError } from "axios";
import { authToken, clearAuthToken } from "@/api/authToken";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json",
  },
});

/** Mensagem padrão para falhas de comunicação (sem resposta do servidor). */
export const NETWORK_ERROR_MESSAGE =
  "Não foi possível conectar. Verifique sua internet e tente novamente.";

client.interceptors.request.use((config) => {
  const token = authToken.value;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    // 401 = token rejeitado pela API. Só descarta se foi o token atual que falhou:
    // uma resposta atrasada de um token antigo não pode apagar uma sessão nova.
    if (error instanceof AxiosError && error.response?.status === 401) {
      const sent = error.config?.headers?.Authorization;
      if (sent && authToken.value && sent === `Bearer ${authToken.value}`) {
        clearAuthToken();
      }
    }

    // Repassa o erro original para quem chamou: sem isso o status HTTP
    // (403, 404, 409...) se perde e a promise resolve como se tivesse dado certo.
    return Promise.reject(error);
  }
)

/** Raiz da API, fora do prefixo de versão (ex.: https://host/api para /api/user). */
export function getApiRootUrl(): string {
  return String(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/v\d+\/?$/, '');
}

export function getApiErrorMessage(error: unknown): string {
  if (error instanceof AxiosError) {
    return error.response?.data?.message ?? error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export function getApiErrorStatus(error: unknown): number | undefined {
  if (error instanceof AxiosError) {
    return error.response?.status;
  }
  return undefined;
}

/** Requisição que não chegou a ter resposta (offline, timeout, CORS, servidor fora). */
export function isNetworkError(error: unknown): boolean {
  return error instanceof AxiosError && !error.response;
}

export default client;
