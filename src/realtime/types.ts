import type { Message } from '../types/api';

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error';

export type ChatSocketEvent =
  | { type: 'chat_message'; message: string; message_id: string; sender_id: string | number; sender_name: string; status: string; timestamp: string; is_pinned?: boolean; message_type?: string; attachments?: Message['attachments']; voice_message_url?: string | null; voice_duration?: number | null; parent_details?: Message['parent_details'] }
  | { type: 'message_pinned' | 'message_unpinned'; message_id: string; is_pinned: boolean }
  | { type: 'reaction_update'; message_id: string; reaction_records?: Message['reactions'] | null }
  | { type: 'message_update'; message_id: string; message: string }
  | { type: 'message_deleted'; message_id: string; deleted_at: string | null; deleted_by: string | number }
  | { type: 'typing'; sender_id: string | number; sender_name: string; is_typing: boolean }
  | { type: 'user_status_change'; user_id: string | number; status: string }
  | { type: 'error'; message: string };

export type ChatSocketMessage = {
  type: 'chat_message' | 'typing';
  message: string;
  message_type?: string;
  message_id?: string;
  parent_message_id?: string | null;
  timestamp?: string;
  is_typing?: boolean;
};

export type ChatSocketOptions = {
  channelId: string;
  onEvent: (event: ChatSocketEvent) => void;
  onStateChange?: (state: ConnectionState) => void;
  maxReconnectAttempts?: number;
};

export function parseChatSocketEvent(value: string): ChatSocketEvent | null {
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed === null || typeof parsed !== 'object' || typeof (parsed as { type?: unknown }).type !== 'string') return null;
    if ((parsed as { type: string }).type === 'message_delete') {
      return { ...parsed, type: 'message_deleted' } as ChatSocketEvent;
    }
    return parsed as ChatSocketEvent;
  } catch {
    return null;
  }
}

export function socketEventToMessage(event: Extract<ChatSocketEvent, { type: 'chat_message' }>, channelId: string): Message {
  return {
    id: event.message_id,
    channel: channelId,
    sender: event.sender_id,
    sender_details: {
      id: event.sender_id,
      username: event.sender_name,
      email: '',
      first_name: event.sender_name,
      last_name: '',
      full_name: event.sender_name,
      role: '',
      avatar: null,
      professional_role: '',
      bio: '',
      status: 'ONLINE',
      theme: 'LIGHT',
      timezone: 'UTC',
    },
    content: event.message,
    message_type: event.message_type ?? 'TEXT',
    status: event.status,
    parent_message: event.parent_details?.id ?? null,
    parent_details: event.parent_details ?? null,
    created_at: event.timestamp,
    is_deleted: false,
    is_pinned: event.is_pinned ?? false,
    attachments: event.attachments ?? [],
    voice_message_url: event.voice_message_url,
    voice_duration: event.voice_duration,
    reactions: [],
  };
}
