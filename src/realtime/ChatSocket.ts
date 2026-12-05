import { chatApi } from '../api';
import { env } from '../config';
import { parseChatSocketEvent, type ChatSocketMessage, type ChatSocketOptions, type ConnectionState } from './types';

const MAX_BACKOFF_MS = 30_000;

export class ChatSocket {
  private readonly options: ChatSocketOptions;
  private readonly seenEventIds = new Set<string>();
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private connecting = false;
  private generation = 0;
  private manuallyClosed = false;
  private state: ConnectionState = 'idle';

  constructor(options: ChatSocketOptions) {
    this.options = options;
  }

  async connect(): Promise<void> {
    if (this.connecting || this.reconnectTimer) return;
    if (this.reconnectAttempts >= (this.options.maxReconnectAttempts ?? 8)) this.reconnectAttempts = 0;
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) return;
    if (!env.wsUrl) {
      this.setState('error');
      return;
    }
    this.manuallyClosed = false;
    this.setState(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
    const generation = this.generation;
    this.connecting = true;
    let socket: WebSocket;
    try {
      const { protocol } = await chatApi.getSocketTicket(this.options.channelId);
      if (generation !== this.generation) return;
      socket = new WebSocket(`${env.wsUrl}/ws/chat/${encodeURIComponent(this.options.channelId)}/`, protocol);
    } catch {
      if (generation !== this.generation) return;
      this.setState('error');
      this.scheduleReconnect();
      return;
    } finally {
      if (generation === this.generation) this.connecting = false;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.reconnectAttempts = 0;
      this.setState('connected');
    };
    socket.onmessage = (message) => {
      if (this.socket !== socket) return;
      const event = parseChatSocketEvent(String(message.data));
      if (!event) return;
      const eventId = event.type === 'chat_message' ? event.message_id : undefined;
      if (eventId && this.seenEventIds.has(eventId)) return;
      if (eventId) {
        this.seenEventIds.add(eventId);
        if (this.seenEventIds.size > 500) this.seenEventIds.delete(this.seenEventIds.values().next().value ?? eventId);
      }
      this.options.onEvent(event);
    };
    socket.onerror = () => {
      if (this.socket === socket) this.setState('error');
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (!this.manuallyClosed) this.scheduleReconnect();
      else this.setState('disconnected');
    };
  }

  send(message: ChatSocketMessage): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  close(): void {
    this.manuallyClosed = true;
    this.generation += 1;
    this.connecting = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.socket?.close();
    this.socket = null;
    this.setState('disconnected');
  }

  private scheduleReconnect(): void {
    const limit = this.options.maxReconnectAttempts ?? 8;
    if (this.reconnectAttempts >= limit) {
      this.setState('disconnected');
      return;
    }
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, MAX_BACKOFF_MS);
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.connect();
    }, delay);
  }

  private setState(state: ConnectionState): void {
    this.state = state;
    this.options.onStateChange?.(state);
  }
}
