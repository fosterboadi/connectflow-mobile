import type { JsonObject } from '../types/api';

export function getApiErrorMessage(status: number, body: JsonObject | null): string {
  if (typeof body?.detail === 'string') return body.detail;
  if (typeof body?.message === 'string') return body.message;
  if (typeof body?.error === 'string') return body.error;
  if (status === 400 && body) {
    const messages = Object.entries(body).flatMap(([field, value]) => {
      const errors = typeof value === 'string' ? [value] : Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
      return errors.map((error) => field === 'non_field_errors' ? error : field.replaceAll('_', ' ') + ': ' + error);
    });
    if (messages.length) return messages.join('\n');
  }
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return 'The requested resource was not found.';
  if (status === 409) return 'This change conflicts with an existing record.';
  if (status === 422) return 'Some of the submitted data is invalid.';
  if (status === 429) return 'Too many requests. Please wait and try again.';
  if (status >= 500) return 'The server is temporarily unavailable.';
  return `Request failed with status ${status}.`;
}

export function parseApiResponse(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function collectionResults<T>(collection: T[] | { results: T[] }): T[] {
  if (Array.isArray(collection)) return collection;
  if (Array.isArray(collection?.results)) return collection.results;
  throw new Error('The server returned an invalid list.');
}
