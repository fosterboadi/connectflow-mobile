import { apiClient } from '../api';
import type { Call } from '../types/api';

type Collection<T> = T[] | { results: T[] };

function results<T>(collection: Collection<T>): T[] {
  return Array.isArray(collection) ? collection : collection.results;
}

export const callApi = {
  list(): Promise<Call[]> {
    return apiClient.get<Collection<Call>>('calls/').then(results);
  },
};

export function getCallWebSocketPath(callId: string): string {
  return `/ws/call/${encodeURIComponent(callId)}/`;
}

export const callCapabilities = {
  canListCalls: true,
  canInitiateCalls: false,
  canJoinCalls: false,
  canSignalCalls: false,
} as const;
