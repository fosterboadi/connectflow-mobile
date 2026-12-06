# ConnectFlow Mobile

ConnectFlow Mobile is an Expo and TypeScript React Native application organized by feature boundary under `src/`.

## Local development

1. Install Node.js (the active LTS release is recommended).
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env`.
4. Set the API and Firebase client values in `.env`.
5. Start Expo with `npm start`, or use `npm run web` for the browser preview.

The API client defaults to the Django API v1 prefix (`/api/v1`). Firebase email/password authentication supplies ID tokens, which are sent as bearer headers to the Django API. The reference backend exposes profile data at `/api/v1/users/me/`, notifications through `/api/v1/notifications/`, chat resources under `/api/v1/channels/` and `/api/v1/messages/`, and chat WebSockets at `ws/chat/<channel_id>/`.

## Checks

- `npm run typecheck`
- `npm run lint`
- `npm test`
- `npm run web`
- `npm run web`

Do not commit `.env` files, credentials, tokens, private URLs, or user data.

On iOS and Android, authentication tokens are stored with Expo SecureStore. The Expo web preview uses an in-memory session fallback because SecureStore's native implementation is unavailable in browsers; refreshing the browser requires signing in again.

The typed chat WebSocket service is prepared for `ws/chat/<channel_id>/` with bounded reconnects and duplicate-event protection. The current Django ASGI reference wraps WebSockets with Django's cookie-based `AuthMiddlewareStack`, not Firebase bearer-token authentication, so mobile realtime remains disabled until the backend exposes a token-compatible WebSocket authentication contract.

Expo notification permission handling is isolated under `src/notifications`. Browser builds report notifications as unsupported and native builds request permission only when the feature is used. The verified calls API currently exposes read-only call and participant resources; mobile call initiation, joining, and WebRTC signaling remain disabled until the backend exposes mobile-compatible endpoints and token-authenticated WebSockets.

## Environment

Copy `.env.example` to `.env`. Required values are `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_PREFIX`, `EXPO_PUBLIC_WS_URL`, and the six `EXPO_PUBLIC_FIREBASE_*` client configuration values. Firebase client configuration is public application configuration; never put Firebase Admin service-account JSON or private keys in this file. Render's Firebase Admin variables stay server-side.

The current mobile API target is configured locally with the deployed Render origin when available. Do not commit `.env`; use separate files or CI environment variables for development, staging, and production.

## Firebase authentication

Registration is available from the sign-in screen. New users receive a Firebase verification email, and the Profile screen provides verification status, refresh, and resend actions.

The Workspace header includes Settings for profile/security access, notification and layout preferences, switching accounts, and logging out.

Conversation screens support channel search and filtering, session favorites, message search, live connection status, incoming socket messages when the backend authorizes the socket, typing indicators, threaded replies, follow-up saves for the current chat session, pull-to-refresh, and server-provided reaction display. These features borrow WhatsApp/Messenger's low-friction message actions, Teams' project-channel structure, and Discord's search/thread discipline while staying focused on helping teams find decisions and keep project work moving rather than recreating a consumer social feed.

The mobile app signs in with Firebase email/password and sends the resulting Firebase ID token to Django as `Authorization: Bearer <id-token>`. Required public client settings are:

Backend integration requirements for the chat experience are documented in [BACKEND_CHAT_INTEGRATION.md](./BACKEND_CHAT_INTEGRATION.md).

```text
EXPO_PUBLIC_FIREBASE_API_KEY
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN
EXPO_PUBLIC_FIREBASE_PROJECT_ID
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
EXPO_PUBLIC_FIREBASE_APP_ID
```

Do not place `FIREBASE_CREDENTIALS_JSON`, private keys, or Firebase Admin credentials in the mobile environment.

## Current backend assumptions

- REST API: `${EXPO_PUBLIC_API_URL}${EXPO_PUBLIC_API_PREFIX}`.
- Firebase bearer authentication is supported by the inspected DRF API.
- Chat REST resources are available under `channels/` and `messages/`.
- Browser previews require the current Codespaces origin to be allowed by Django CORS.
- The inspected WebSocket stack uses Django session middleware and does not yet authenticate Firebase bearer tokens for native mobile sockets. The mobile socket service therefore remains a safe preparation layer with bounded reconnects; it does not claim realtime delivery until that backend contract is added.
- Calls expose read-only API resources, but mobile call initiation and WebRTC signaling are not enabled without a token-authenticated mobile signaling contract.

## Build

Use Expo's platform commands after configuring platform credentials:

```bash
npm run android
npm run ios
```

To create an installable Android APK with EAS:

```bash
npx eas login
npm run build:android
```

Download the APK from the EAS build page when the build completes, then open it on an Android device to install it. Configure the same `EXPO_PUBLIC_*` values in EAS environment variables before building a production-ready binary.
### Native channel calls

Start a voice or video call from the conversation header. Invitees open the call invitation from Activity and explicitly join before the app enables media. The native WebRTC module requires a custom Android or iOS build. The Expo web export continues to use the existing Django browser call workflow.

Set `EXPO_PUBLIC_WS_URL` to the backend's secure WebSocket origin (`wss://`). Django accepts an optional `CONNECTFLOW_CALL_ICE_SERVERS` JSON array of WebRTC ICE server objects. Use an authenticated TURN relay for networks where peer-to-peer connectivity is blocked. Keep TURN server secrets on the backend and use restricted credentials that may be shared with participants. Without this setting, the app uses a STUN server for direct connectivity.

Build the Android preview using the repository's `npm run build:android` command with an authenticated Expo account. Test with two signed-in devices in the same channel. Verify voice and video in both directions, permission denial, microphone mute, camera toggle, invitation decline, and end-call cleanup. Repeat on separate networks with TURN configured.
