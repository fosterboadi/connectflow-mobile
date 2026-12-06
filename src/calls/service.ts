import { apiClient } from '../api';
import type { Call } from '../types/api';

type Collection<T> = T[] | { results: T[] };

function results<T>(collection: Collection<T>): T[] {
  return Array.isArray(collection) ? collection : collection.results;
}

export type IceServer = { urls: string | string[]; username?: string; credential?: string };
export type CallKind = 'AUDIO' | 'VIDEO';

function callPath(id: string) {
  return 'calls/' + encodeURIComponent(id) + '/';
}

export const callApi = {
  get(id: string): Promise<Call> {
    return apiClient.get(callPath(id));
  },
  start(channel: string, call_type: CallKind): Promise<Call> {
    return apiClient.post('calls/start/', { channel, call_type });
  },
  join(id: string): Promise<{ protocol: string; ice_servers: IceServer[] }> {
    return apiClient.post(callPath(id) + 'join/');
  },
  finish(id: string, action: 'end' | 'leave' | 'reject'): Promise<Call> {
    return apiClient.post(callPath(id) + action + '/');
  },
  list(): Promise<Call[]> {
    return apiClient.get<Collection<Call>>('calls/').then(results);
  },
};

export function getCallWebSocketPath(callId: string): string {
  return `/ws/call/${encodeURIComponent(callId)}/`;
}
