# ConnectFlow Chat Backend Integration

This document describes the backend work required to connect the current ConnectFlow mobile chat experience to durable collaboration functionality.

The mobile app already provides the user interface for:

- Channel browsing, search, filtering, and session favorites
- Channel info with overview, members, shared media, files, links, notification controls, and chat export
- Conversation-level message search
- Message sending
- Threaded replies
- Long-press message actions
- Session-only “Save for follow-up”
- Server-provided reaction display
- Typing indicators
- WebSocket connection state and incoming events
- Pull-to-refresh

The backend should make these features durable, permission-aware, and consistent across mobile and web clients.

## Channel info and shared content

The mobile channel-info screen is opened by tapping the channel name in a conversation. It currently reads the existing channel and message endpoints, derives shared links and attachments from message history, and uses the native share sheet for a text export.

For a complete WhatsApp/Telegram-style info experience, add:

```http
GET   /api/v1/channels/{channel_id}/members/
GET   /api/v1/channels/{channel_id}/shared/?type=media
GET   /api/v1/channels/{channel_id}/shared/?type=files
GET   /api/v1/channels/{channel_id}/shared/?type=links
PATCH /api/v1/channels/{channel_id}/notification-settings/
POST  /api/v1/channels/{channel_id}/exports/
GET   /api/v1/channels/{channel_id}/exports/{export_id}/
```

Members should return display name, avatar, role, presence, and permissions without exposing private profile data. Shared-content endpoints should be cursor-paginated and permission-filtered. Export jobs should be asynchronous for large channels, support text-only and media-inclusive modes, enforce retention/access policy, and return a signed download URL rather than placing private content in logs or notifications.

## Current API assumptions

The mobile app currently targets:

```text
REST: ${EXPO_PUBLIC_API_URL}${EXPO_PUBLIC_API_PREFIX}
Channels: GET channels/
Messages: GET channels/{channel_id}/messages/
Send message: POST messages/
WebSocket: ws/chat/{channel_id}/
```

The current mobile client sends Firebase ID tokens as:

```http
Authorization: Bearer <firebase-id-token>
```

The existing WebSocket stack uses Django session authentication. Native mobile clients need a token-compatible WebSocket authentication contract before realtime delivery can be considered production-ready.

## 1. WebSocket authentication

Add Firebase bearer-token authentication to the ASGI WebSocket middleware or consumer.

Recommended options, in order of preference:

1. A short-lived WebSocket ticket obtained from an authenticated REST endpoint.
2. A standard `Authorization: Bearer <token>` WebSocket handshake header if supported by the deployment stack.
3. A tightly controlled access token in the WebSocket URL only if the first two options are unavailable. URL tokens must be short-lived and never logged.

Recommended ticket endpoint:

```http
POST /api/v1/chat/ws-ticket/
Authorization: Bearer <firebase-id-token>
```

Response:

```json
{
  "ticket": "short-lived-ticket",
  "expires_at": "2026-10-07T17:00:00Z"
}
```

The ticket should be:

- Bound to the authenticated user
- Short-lived, preferably no longer than five minutes
- Single-use where practical
- Validated before the channel connection is accepted
- Rejected if the user does not belong to the channel

The mobile client can then connect using the ticket according to the backend’s chosen contract.

## 2. Channel endpoints

The existing channel list should return enough information for the current inbox UI.

### List channels

```http
GET /api/v1/channels/
Authorization: Bearer <firebase-id-token>
```

Recommended response fields:

```json
{
  "id": "channel-id",
  "name": "planning",
  "display_name": "Planning",
  "description": "Project planning and decisions",
  "channel_type": "PROJECT",
  "project": "project-id",
  "project_name": "ConnectFlow",
  "is_private": false,
  "read_only": false,
  "member_count": 8,
  "unread_count": 4,
  "mention_count": 1,
  "last_message": {
    "id": "message-id",
    "content": "The release checklist is ready.",
    "sender_name": "Alex",
    "created_at": "2026-10-07T16:30:00Z"
  },
  "last_read_at": "2026-10-07T16:00:00Z",
  "is_muted": false,
  "created_at": "2026-10-01T12:00:00Z"
}
```

The current mobile client can work with the existing fields, but `project`, `unread_count`, `mention_count`, `last_message`, `last_read_at`, and `is_muted` are needed for a useful collaboration inbox.

### Channel details

```http
GET /api/v1/channels/{channel_id}/
```

Return:

- Channel metadata
- Project metadata
- Member summary
- Permissions for the current user
- Pinned resources/messages
- Notification preferences

### Channel membership

```http
GET    /api/v1/channels/{channel_id}/members/
POST   /api/v1/channels/{channel_id}/members/
DELETE /api/v1/channels/{channel_id}/members/{user_id}/
```

Every channel and message endpoint must enforce membership and channel permissions server-side.

## 3. Message endpoints

### List messages

```http
GET /api/v1/channels/{channel_id}/messages/?before=<cursor>&limit=50
```

Recommended response:

```json
{
  "results": [],
  "next": "cursor-or-null",
  "previous": "cursor-or-null"
}
```

Use cursor pagination rather than loading the entire conversation. Messages should be ordered oldest-to-newest in the response used by the mobile timeline, or the contract should clearly document the ordering.

Recommended message fields:

```json
{
  "id": "message-id",
  "channel": "channel-id",
  "sender": "user-id",
  "sender_details": {},
  "content": "Please review the delivery checklist.",
  "message_type": "TEXT",
  "status": "SENT",
  "parent_message": null,
  "parent_details": null,
  "created_at": "2026-10-07T16:30:00Z",
  "updated_at": null,
  "edited_at": null,
  "is_deleted": false,
  "attachments": [],
  "reactions": [],
  "is_saved": false,
  "is_pinned": false,
  "task_link": null
}
```

### Send a message

```http
POST /api/v1/messages/
```

Request:

```json
{
  "channel": "channel-id",
  "content": "Please review the delivery checklist.",
  "message_type": "TEXT",
  "parent_message": null,
  "client_id": "client-generated-id"
}
```

`client_id` should be accepted for idempotency so a retry does not create duplicate messages.

For replies:

```json
{
  "channel": "channel-id",
  "content": "I reviewed it and added the missing QA step.",
  "message_type": "TEXT",
  "parent_message": "message-id",
  "client_id": "client-generated-id"
}
```

### Edit and delete

```http
PATCH  /api/v1/messages/{message_id}/
DELETE /api/v1/messages/{message_id}/
```

Recommended behavior:

- Restrict editing/deleting according to workspace policy.
- Preserve an audit trail for project-critical messages.
- Return `updated_at` and `edited_at`.
- Use a tombstone for deleted messages so thread context is not broken.

## 4. Reactions

The mobile client already renders the server-provided `reactions` array. Add durable reaction endpoints:

```http
PUT    /api/v1/messages/{message_id}/reactions/{emoji}/
DELETE /api/v1/messages/{message_id}/reactions/{emoji}/
```

Recommended response:

```json
{
  "message_id": "message-id",
  "reactions": [
    {
      "id": "reaction-id",
      "emoji": "✅",
      "user_id": "user-id",
      "username": "alex",
      "created_at": "2026-10-07T16:35:00Z"
    }
  ]
}
```

Recommended rules:

- One reaction per user per emoji per message.
- A user can add multiple different emoji reactions if workspace policy allows.
- Enforce channel membership.
- Emit a realtime `reaction_update` event.

## 5. Saves and pins

The current mobile save action is session-only. Replace it with persistent personal saves:

```http
POST   /api/v1/messages/{message_id}/save/
DELETE /api/v1/messages/{message_id}/save/
GET    /api/v1/me/saved-messages/
```

Shared pins should be separate from personal saves:

```http
POST   /api/v1/channels/{channel_id}/pins/
GET    /api/v1/channels/{channel_id}/pins/
DELETE /api/v1/channels/{channel_id}/pins/{pin_id}/
```

Each pin should support:

- Message or resource reference
- Label: `DECISION`, `SPEC`, `MILESTONE`, `LINK`, or `OTHER`
- Optional note
- Creator
- Created and updated timestamps
- Permission-aware removal

## 6. Read, unread, mentions, and activity

Add per-user read state. Do not use read state as task completion state.

```http
POST /api/v1/channels/{channel_id}/read/
```

Request:

```json
{
  "message_id": "latest-message-seen"
}
```

Add activity endpoints:

```http
GET  /api/v1/me/activity/?filter=all
GET  /api/v1/me/activity/?filter=mentions
GET  /api/v1/me/activity/?filter=replies
GET  /api/v1/me/activity/?filter=assigned
POST /api/v1/me/activity/mark-all-read/
```

The activity model should distinguish:

- Unread channel messages
- Direct mentions
- Thread replies
- Task assignments
- Reactions to the user’s message
- Pinned or decision updates

Mention parsing should support:

```text
@username
@project
@role
```

The backend must validate mentions and avoid notifying users who cannot access the channel.

## 7. Search

Add message search scoped to a channel:

```http
GET /api/v1/channels/{channel_id}/messages/search/?q=checklist
```

Add global collaboration search:

```http
GET /api/v1/search/?q=checklist&type=all&project=<project_id>&author=<user_id>&after=<date>&before=<date>
```

Search should cover:

- Messages
- Replies
- Projects
- Tasks
- Channels
- People
- Attachments
- Pinned messages

Recommended filters:

- Project
- Channel
- Author
- Date range
- Mentions
- Has attachment
- Has task
- Saved
- Pinned

Search results should include a deep link target:

```json
{
  "type": "message",
  "id": "message-id",
  "channel_id": "channel-id",
  "project_id": "project-id",
  "snippet": "The release checklist is ready.",
  "created_at": "2026-10-07T16:30:00Z"
}
```

## 8. Convert messages into project work

This is a core ConnectFlow differentiator. Users should be able to convert a message into a task while preserving its context.

```http
POST /api/v1/messages/{message_id}/task/
```

Request:

```json
{
  "project": "project-id",
  "title": "Review the delivery checklist",
  "description": "Created from a conversation message.",
  "assigned_to": "user-id",
  "due_date": "2026-10-10",
  "status": "TODO"
}
```

Response:

```json
{
  "task": {},
  "source_message": "message-id",
  "deep_link": "connectflow://messages/message-id"
}
```

The message response should expose:

```json
{
  "task_link": {
    "id": "task-id",
    "title": "Review the delivery checklist",
    "status": "TODO",
    "due_date": "2026-10-10"
  }
}
```

This keeps project decisions connected to execution instead of leaving them buried in chat.

## 9. Attachments and rich content

Add an upload flow that does not require sending large binary files through the message endpoint.

Recommended flow:

```http
POST /api/v1/uploads/presign/
POST /api/v1/messages/{message_id}/attachments/
```

Attachment fields:

```json
{
  "id": "attachment-id",
  "name": "release-checklist.pdf",
  "content_type": "application/pdf",
  "size": 248000,
  "url": "signed-download-url",
  "thumbnail_url": null,
  "alt_text": "Release checklist document",
  "created_at": "2026-10-07T16:40:00Z"
}
```

The backend should support:

- File size and content-type limits
- Virus scanning
- Signed download URLs
- Upload cancellation and retry
- Permission checks on downloads
- Image thumbnails
- Accessibility alt text
- Attachment deletion according to retention policy

## 10. Notifications and channel preferences

Add per-user preferences at workspace, channel, and thread levels:

```http
GET   /api/v1/channels/{channel_id}/notification-settings/
PATCH /api/v1/channels/{channel_id}/notification-settings/
```

Recommended settings:

```json
{
  "mode": "all",
  "notify_mentions": true,
  "notify_replies": true,
  "notify_assignments": true,
  "notify_reactions": false,
  "muted_until": null,
  "digest": "none"
}
```

Supported modes should include:

- All activity
- Mentions and direct replies
- Task assignments only
- Muted

Push notifications should deep-link to a project, channel, thread, message, or task.

## 11. WebSocket event contract

The current mobile client understands these event types:

```text
chat_message
message_update
message_deleted
typing
user_status_change
error
```

Add the following events:

```text
reaction_update
read_receipt
message_pinned
message_unpinned
message_saved
task_created_from_message
channel_updated
```

Example message event:

```json
{
  "type": "chat_message",
  "message_id": "message-id",
  "channel_id": "channel-id",
  "message": "Please review the checklist.",
  "sender_id": "user-id",
  "sender_name": "Alex",
  "status": "SENT",
  "parent_message_id": null,
  "timestamp": "2026-10-07T16:30:00Z"
}
```

Example reaction event:

```json
{
  "type": "reaction_update",
  "message_id": "message-id",
  "reactions": []
}
```

Example typing event:

```json
{
  "type": "typing",
  "channel_id": "channel-id",
  "sender_id": "user-id",
  "sender_name": "Alex",
  "is_typing": true
}
```

Typing events should be throttled and should expire server-side. They must never be persisted as messages.

Every event should include a stable event ID or message ID so clients can safely deduplicate reconnect/retry delivery.

## 12. Permissions and security

Enforce permissions on every REST and WebSocket operation:

- User belongs to the workspace.
- User can access the project.
- User belongs to the channel.
- Channel is not read-only for write operations.
- User can edit/delete/pin according to policy.
- User can access referenced files and tasks.
- Private channel data is never included in global search for unauthorized users.

Also implement:

- Rate limits for message sending, search, reactions, and uploads
- Message content validation and length limits
- Safe rendering/escaping of rich text
- Audit logging for edits, deletes, pins, permissions, and task conversion
- Retention and export policy
- Abuse/reporting controls

## 13. Suggested implementation order

### Phase 1: Connect the existing mobile experience

1. Firebase-authenticated WebSocket handshake or short-lived ticket
2. Message cursor pagination
3. Stable message/event schema
4. Thread replies
5. Typing and incoming message events
6. Channel membership and permission enforcement

### Phase 2: Make collaboration durable

1. Reactions
2. Persistent saved messages
3. Shared pins
4. Read/unread state
5. Mentions and activity inbox
6. Channel notification preferences

### Phase 3: Connect chat to project execution

1. Convert message to task
2. Task backlink to source message
3. Project/channel search
4. Decisions and pinned project knowledge
5. Push notification deep links

### Phase 4: Rich collaboration

1. Attachments and previews
2. Voice messages with transcription
3. Presence and availability
4. Polls or lightweight decision cards
5. File versioning and shared resources

## Acceptance checklist

The integration is ready for production testing when:

- A native client can authenticate and reconnect to a channel WebSocket.
- A message sent from mobile appears once on all authorized clients.
- A retried send does not create duplicate messages.
- Replies preserve parent-message context.
- Typing indicators are ephemeral and do not create stored messages.
- Unauthorized users cannot list, search, receive, or send channel content.
- Reactions, saves, pins, and read state persist across devices.
- A message can become a task with a backlink in both directions.
- Search returns only authorized content and links to the source.
- Attachments enforce file, malware, and permission policies.
- Push notifications open the correct project/channel/thread/message.
- Audit and retention requirements are documented and tested.
