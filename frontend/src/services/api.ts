import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { env } from '../config/env';
import type { ApiErrorBody } from '../types';
import { storage } from '../utils/storage';

export const CART_TOKEN_HEADER = 'X-Cart-Token';

export const api = axios.create({
  baseURL: env.apiUrl,
  // Render (offre gratuite) met ~50 s à sortir de veille : on laisse le temps au réveil.
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

/** Joint le JWT et le jeton de panier invité à chaque requête. */
export function attachCredentials(config: InternalAxiosRequestConfig): InternalAxiosRequestConfig {
  const authToken = storage.getAuthToken();
  const cartToken = storage.getCartToken();
  if (authToken) config.headers.set('Authorization', `Bearer ${authToken}`);
  if (cartToken) config.headers.set(CART_TOKEN_HEADER, cartToken);
  return config;
}

/** Mémorise le jeton de panier renvoyé par l'API (création à la volée). */
export function captureCartToken(response: AxiosResponse): AxiosResponse {
  const token = response.headers?.[CART_TOKEN_HEADER.toLowerCase()];
  if (typeof token === 'string' && token) storage.setCartToken(token);
  return response;
}

api.interceptors.request.use(attachCredentials);
api.interceptors.response.use(captureCartToken);

/** Extrait un message lisible de n'importe quelle erreur (réseau, API, JS). */
export function getErrorMessage(error: unknown, fallback = 'Une erreur est survenue'): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<ApiErrorBody>;
    if (axiosError.response?.data?.error?.message) return axiosError.response.data.error.message;
    if (axiosError.code === 'ECONNABORTED') return 'Le serveur met trop de temps à répondre';
    if (!axiosError.response) return 'Impossible de joindre le serveur';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function getErrorStatus(error: unknown): number | undefined {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}
