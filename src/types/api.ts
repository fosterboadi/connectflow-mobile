export type JsonObject = Record<string, unknown>;

export type ApiErrorBody = {
  detail?: string;
  message?: string;
  [key: string]: unknown;
};

export type User = {
  id: number | string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: string;
  avatar: string | null;
  professional_role: string;
  bio: string;
  status: string;
  theme: string;
  timezone: string;
  email_verified?: boolean;
  organization?: string | null;
};

export type Channel = {
  id: string;
  name: string;
  description: string;
  channel_type: string;
  is_private: boolean;
  read_only: boolean;
  member_count: number;
  display_name?: string;
  project_name?: string;
  unread_count?: number;
  last_message?: {
    content: string;
    created_at: string;
    sender_name?: string;
  } | null;
  created_at: string;
};

export type Message = {
  id: string;
  channel: string;
  sender: number | string;
  sender_details: User;
  content: string;
  message_type: string;
  status: string;
  parent_message: string | null;
  parent_details: { id: string; sender_name: string; content: string } | null;
  created_at: string;
  is_deleted: boolean;
  is_starred?: boolean;
  is_pinned?: boolean;
  voice_message_url?: string | null;
  voice_duration?: number | null;
  attachments: { id: string; name?: string; url: string; is_image: boolean; is_video: boolean }[];
  reactions: { id: string; emoji: string; username: string; user?: number | string }[];
};

export type Notification = {
  id: string;
  sender_name: string;
  notification_type: string;
  title: string;
  content: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

export type Call = {
  id: string;
  call_type: string;
  status: string;
  initiator: number | string;
  channel: string;
  channel_name: string;
  room_id: string;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
};

export type ProjectMember = Pick<User, 'id' | 'username' | 'full_name'>;

export type ProjectMilestone = {
  id: string;
  project: string;
  title: string;
  description: string;
  target_date: string | null;
  is_completed: boolean;
  completed_at: string | null;
};

export type Project = {
  id: string;
  name: string;
  description: string;
  host_organization_name: string;
  created_at: string;
  milestones: ProjectMilestone[];
};

export type ProjectTask = {
  id: string;
  project: string;
  title: string;
  description: string;
  status: string;
  due_date: string | null;
  assigned_to_details: User | null;
  can_edit?: boolean;
  created_at: string;
};

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(message: string, status: number, body: ApiErrorBody | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}
