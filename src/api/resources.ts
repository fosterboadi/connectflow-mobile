import { apiClient } from './client';
import type { Channel, Message, Notification, Project, ProjectTask, User } from '../types/api';
import { collectionResults } from './response';

type Collection<T> = T[] | { results: T[] };

export const chatApi = {
  getSocketTicket(channelId: string): Promise<{ protocol: string }> {
    return apiClient.post(`channels/${encodeURIComponent(channelId)}/socket-ticket/`);
  },

  async listChannels(): Promise<Channel[]> {
    return collectionResults(await apiClient.get<Collection<Channel>>('channels/'));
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

export const projectApi = {
  get(id: string): Promise<Project> {
    return apiClient.get<Project>(`projects/${id}/`);
  },

  listTasks(projectId: string): Promise<ProjectTask[]> {
    return apiClient.get<Collection<ProjectTask>>(`project-tasks/?project=${encodeURIComponent(projectId)}`).then(collectionResults);
  },

  createTask(input: Pick<ProjectTask, 'project' | 'title' | 'description' | 'status' | 'due_date'>): Promise<ProjectTask> {
    return apiClient.post<ProjectTask>('project-tasks/', input);
  },
};
