import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = { Login: undefined; Register: undefined };
export type AppStackParamList = {
  Home: undefined;
  JoinProject: undefined;
  TimeOff: undefined;
  Bookings: undefined;
  WorkspaceSearch: undefined;
  MemberDirectory: undefined;
  MemberProfile: { memberId: string };
  EditWorkspaceForm: { formId?: string };
  WorkspaceForm: { formId: string };
  Performance: undefined;
  Documents: { folderId: string; title: string } | undefined;
  DocumentDetails: { id: string; title: string };
  ProjectGovernance: { projectId: string };
  ProjectAnalytics: { projectId: string };
  ProjectFiles: { projectId: string };
  ProjectMembership: { projectId: string };
  ProjectMeetings: { projectId: string };
  StartDirect: undefined;
  ForwardMessage: { messageId: string };
  CreateTicket: undefined;
  FeatureList: { featureKey: string; itemId?: string };
  ProjectDetail: { projectId: string; title: string };
  Conversations: undefined;
  ConversationDetail: { channelId: string; title: string };
  NativeCall: { channelId: string } | { callId: string };
  ChannelInfo: { channelId: string; title: string };
  Notifications: { notificationId?: string } | undefined;
  Profile: undefined;
  Administration: { section: "billing" | "platform" };
  Settings: undefined;
};
export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>;
  App: NavigatorScreenParams<AppStackParamList>;
};
