export type FeatureDefinition = {
  key: string;
  group: 'People' | 'Work' | 'Operations' | 'Resources';
  title: string;
  description: string;
  endpoint: string;
  fields: string[];
};

export const featureCatalog: FeatureDefinition[] = [
  { key: 'organizations', group: 'People', title: 'Organizations', description: 'Organization details and membership context', endpoint: 'organizations/', fields: ['name', 'code', 'industry', 'timezone'] },
  { key: 'departments', group: 'People', title: 'Departments', description: 'Departments and active member counts', endpoint: 'departments/', fields: ['name', 'description', 'member_count', 'is_active'] },
  { key: 'teams', group: 'People', title: 'Teams', description: 'Teams, managers, and departments', endpoint: 'teams/', fields: ['name', 'department_name', 'manager_details.username', 'member_count'] },
  { key: 'projects', group: 'Work', title: 'Projects', description: 'Shared projects and delivery status', endpoint: 'projects/', fields: ['name', 'description', 'status', 'created_at'] },
  { key: 'tasks', group: 'Work', title: 'Project tasks', description: 'Assigned work and due dates', endpoint: 'project-tasks/', fields: ['title', 'status', 'due_date', 'assigned_to_details.username'] },
  { key: 'performance', group: 'Work', title: 'Performance', description: 'KPIs, reviews, scores, and responsibilities', endpoint: 'kpi-metrics/', fields: ['name', 'description', 'measurement_unit', 'is_active'] },
  { key: 'support', group: 'Operations', title: 'Support', description: 'Support tickets and conversations', endpoint: 'tickets/', fields: ['subject', 'status', 'priority', 'created_at'] },
  { key: 'announcements', group: 'Operations', title: 'Announcements', description: 'Organization announcements', endpoint: 'announcements/', fields: ['title', 'content', 'published_at', 'is_published'] },
  { key: 'bookings', group: 'Operations', title: 'Bookings', description: 'Resources and bookings', endpoint: 'bookings/', fields: ['resource_name', 'start_time', 'end_time', 'status'] },
  { key: 'time-off', group: 'Operations', title: 'Time off', description: 'Leave requests and balances', endpoint: 'leave-requests/', fields: ['leave_type_name', 'start_date', 'end_date', 'status'] },
  { key: 'calls', group: 'Operations', title: 'Calls', description: 'Call history and participants', endpoint: 'calls/', fields: ['call_type', 'status', 'channel_name', 'created_at'] },
  { key: 'documents', group: 'Resources', title: 'Documents', description: 'Folders and shared documents', endpoint: 'documents/', fields: ['title', 'description', 'created_at', 'updated_at'] },
  { key: 'forms', group: 'Resources', title: 'Forms', description: 'Forms and submitted responses', endpoint: 'forms/', fields: ['title', 'description', 'status', 'created_at'] },
];
