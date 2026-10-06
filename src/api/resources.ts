import { apiClient } from './client';
import type { Channel, Message, Notification, User } from '../types/api';
import { collectionResults } from './response';

type Collection<T> = T[] | { results: T[] };

export const chatApi = {
  async listChannels(): Promise<Channel[]> {
    return collectionResults(await apiClient.get<Collection<Channel>>('channels/'));
  },

  async listMessages(channelId: string): Promise<Message[]> {
    return collectionResults(await apiClient.get<Collection<Message>>(`channels/${channelId}/messages/`));
  },

  sendMessage(channelId: string, content: string): Promise<Message> {
    return apiClient.post<Message>('messages/', { channel: channelId, content, message_type: 'TEXT' });
  },
};

export const notificationApi = {
  list(): Promise<Notification[]> {
    return apiClient.get<Collection<Notification>>('notifications/').then(collectionResults);
  },

  markAllRead(): Promise<unknown> {
    return apiClient.post('notifications/mark_all_as_read/');
  },
};

export const profileApi = {
  update(userId: number | string, changes: Partial<Pick<User, 'first_name' | 'last_name' | 'professional_role' | 'bio' | 'timezone'>>): Promise<User> {
    return apiClient.patch<User>(`users/${userId}/`, changes);
  },
};
