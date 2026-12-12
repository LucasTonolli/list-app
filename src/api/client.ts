import axios, { AxiosError } from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json",
  },
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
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

export default client;
