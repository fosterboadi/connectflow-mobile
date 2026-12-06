import { apiClient } from './client';
import type { Channel, Message, Notification, Project, ProjectTask, User } from '../types/api';
import { env } from '../config';
import { collectionResults } from './response';

type Collection<T> = T[] | { results: T[]; next?: string | null };

export async function listApiRecords<T>(endpoint: string): Promise<T[]> {
  const records: T[] = [];
  const base = new URL(env.apiPrefix + '/', 'https://api.invalid');
  const resource = new URL(endpoint, base);
  const visited = new Set<string>();
  let page = resource;
  while (!visited.has(page.search)) {
    visited.add(page.search);
    const result: Collection<T> = await apiClient.get(endpoint.split('?')[0] + page.search);
    records.push(...collectionResults(result));
    if (Array.isArray(result) || !result.next) return records;
    page = new URL(result.next, page);
    if (page.pathname !== resource.pathname) throw new Error('The server returned an invalid page link.');
  }
  throw new Error('The server repeated a page link.');
}

export type ChannelPreference = { notification_level: 'ALL' | 'MENTIONS' | 'DMS' | 'NOTHING'; is_muted: boolean };

export const chatApi = {
  startDirect(recipientId: User['id']): Promise<Channel> {
    return apiClient.post('channels/direct/', { recipient_id: recipientId });
  },

  getPreferences(channelId: string): Promise<ChannelPreference> {
    return apiClient.get(`channels/${encodeURIComponent(channelId)}/preferences/`);
  },

  updatePreferences(channelId: string, updates: Partial<ChannelPreference>): Promise<ChannelPreference> {
    return apiClient.patch(`channels/${encodeURIComponent(channelId)}/preferences/`, updates);
  },

  getSocketTicket(channelId: string): Promise<{ protocol: string }> {
    return apiClient.post(`channels/${encodeURIComponent(channelId)}/socket-ticket/`);
  },

  async listChannels(): Promise<Channel[]> {
    return listApiRecords('channels/');
  },

  getChannel(channelId: string): Promise<Channel> {
    return apiClient.get<Channel>(`channels/${encodeURIComponent(channelId)}/`);
  },

  async listMessages(channelId: string): Promise<Message[]> {
    return collectionResults(await apiClient.get<Collection<Message>>(`channels/${encodeURIComponent(channelId)}/messages/?include_replies=true`));
  },

  markChannelRead(channelId: string, messageId: string): Promise<void> {
    return apiClient.post<void>(`channels/${encodeURIComponent(channelId)}/mark_read/`, { message_id: messageId });
  },

  toggleSavedMessage(messageId: string): Promise<{ is_starred: boolean }> {
    return apiClient.post(`messages/${encodeURIComponent(messageId)}/star/`);
  },

  sendMessage(channelId: string, content: string, parentMessageId: string | null = null, clientMessageId?: string): Promise<Message> {
    return apiClient.post<Message>('messages/', { channel: channelId, content, message_type: 'TEXT', parent_message: parentMessageId, client_message_id: clientMessageId });
  },
};

export const notificationApi = {
  list(): Promise<Notification[]> {
    return listApiRecords('notifications/');
  },

  markRead(id: string): Promise<Notification> {
    return apiClient.patch(`notifications/${encodeURIComponent(id)}/`, { is_read: true });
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

export const projectApi = {
  join(accessCode: string): Promise<Project> {
    return apiClient.post('projects/join/', { access_code: accessCode });
  },

  get(id: string): Promise<Project> {
    return apiClient.get<Project>(`projects/${id}/`);
  },

  listTasks(projectId: string): Promise<ProjectTask[]> {
    return listApiRecords(`project-tasks/?project=${encodeURIComponent(projectId)}`);
  },

  updateTaskStatus(id: string, status: string): Promise<ProjectTask> {
    return apiClient.patch(`project-tasks/${encodeURIComponent(id)}/`, { status });
  },

  createTask(input: Pick<ProjectTask, 'project' | 'title' | 'description' | 'status' | 'due_date'>): Promise<ProjectTask> {
    return apiClient.post<ProjectTask>('project-tasks/', input);
  },
};
