import { authStorage } from '../auth/storage';
import { env } from '../config';
import { ApiError, type JsonObject } from '../types/api';
import { getApiErrorMessage, parseApiResponse } from './response';

export type TokenProvider = () => string | null | Promise<string | null>;
export type ApiClientOptions = {
  baseUrl?: string;
  timeoutMs?: number;
  getToken?: TokenProvider;
  refreshToken?: TokenProvider;
  onUnauthorized?: () => void | Promise<void>;
};
export type RequestOptions = Omit<RequestInit, 'body'> & { body?: JsonObject | unknown[] | string | FormData; timeoutMs?: number };

function safeBody(value: unknown): JsonObject | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as JsonObject : null;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly getToken: TokenProvider;
  private refreshToken?: TokenProvider;
  private onUnauthorized?: () => void | Promise<void>;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? `${env.apiUrl}${env.apiPrefix}`).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? env.apiTimeoutMs;
    this.getToken = options.getToken ?? (() => authStorage.getToken());
    this.refreshToken = options.refreshToken;
    this.onUnauthorized = options.onUnauthorized;
  }

  setUnauthorizedHandler(handler: () => void | Promise<void>): void {
    this.onUnauthorized = handler;
  }

  setTokenRefresher(refresher: TokenProvider): void {
    this.refreshToken = refresher;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const controller = new AbortController();
    const { timeoutMs = this.timeoutMs, ...requestOptions } = options;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    if (!this.baseUrl) throw new ApiError('The API URL is not configured.', 0);
    let token = await this.getToken();
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
    if (options.body !== undefined && !(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
    if (token) headers.set('Authorization', 'Bearer ' + token);

    try {
      const request = (): Promise<Response> => fetch(`${this.baseUrl}/${path.replace(/^\/+/, '')}`, {
        ...requestOptions,
        body: options.body === undefined || typeof options.body === 'string' || options.body instanceof FormData ? options.body : JSON.stringify(options.body),
        headers,
        signal: controller.signal,
      });
      let response = await request();
      let parsed: unknown = parseApiResponse(await response.text());
      if (response.status === 401 && this.refreshToken) {
        const refreshedToken = await this.refreshToken();
        if (refreshedToken && refreshedToken !== token) {
          token = refreshedToken;
          headers.set('Authorization', 'Bearer ' + token);
          response = await request();
          parsed = parseApiResponse(await response.text());
        }
      }
      if (!response.ok) {
        if (response.status === 401) await this.onUnauthorized?.();
        throw new ApiError(getApiErrorMessage(response.status, safeBody(parsed)), response.status, safeBody(parsed));
      }
      if (parsed === null && response.status !== 204) throw new ApiError('The server returned an empty response.', response.status);
      return parsed as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') throw new ApiError('The request timed out.', 408);
      throw new ApiError('Unable to reach the server. Check your connection and try again.', 0);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(path: string, body?: RequestOptions['body'], options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, body, method: 'POST' });
  }

  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  put<T>(path: string, body?: RequestOptions['body'], options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  patch<T>(path: string, body?: RequestOptions['body'], options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, body, method: 'PATCH' });
  }
}

export const apiClient = new ApiClient();
