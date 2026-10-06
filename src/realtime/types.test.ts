import { describe, expect, it } from 'vitest';

import { socketEventToMessage } from './types';
import { parseChatSocketEvent } from './types';

describe('chat realtime boundary', () => {
  it('rejects malformed events and accepts typed message events', () => {
    expect(parseChatSocketEvent('not json')).toBeNull();
    expect(parseChatSocketEvent('{"message":"missing type"}')).toBeNull();
    expect(parseChatSocketEvent('{"type":"chat_message","message":"Hello","message_id":"m1","sender_id":2,"sender_name":"A","status":"SENT","timestamp":"2026-01-01T00:00:00Z"}')).toMatchObject({ type: 'chat_message', message_id: 'm1' });
  });

  it('normalizes a socket message into the app message shape', () => {
    const event = parseChatSocketEvent('{"type":"chat_message","message":"Hello","message_id":"m1","sender_id":2,"sender_name":"A","status":"SENT","timestamp":"2026-01-01T00:00:00Z"}');
    if (!event || event.type !== 'chat_message') throw new Error('Expected chat message');
    expect(socketEventToMessage(event, 'channel-1')).toMatchObject({ id: 'm1', channel: 'channel-1', content: 'Hello', sender: 2 });
  });
});
