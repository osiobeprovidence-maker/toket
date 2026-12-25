# Tocket Android

Flutter Android client connected to the production Tocket Firebase Authentication and Convex deployment.

## Install

The local Tocket.apk build is universal. Split 64-bit and 32-bit APKs are built in
frontend/public/downloads when preparing an updated landing-page download.
The testing APK uses the local debug signing key. Configure a dedicated release signing key before Google Play distribution.

## Features

- Email/password and Google sign-in, account creation and password reset.
- Shared wallet, ticket attachments and history with attendance tracking.
- Profile editing, photo upload, theme and time preferences.
- Super Admin access for the verified authorized account.
- Shared notification inbox and opt-in Android event reminders.
- Chat, Tickets and Play bottom navigation matching the web wallet. Profile, settings and logout remain available from the top-right account menu.
- Convex-backed direct messages, message requests, private event conversations, Circle group messages, read tracking and 20 MB photo/video attachments in direct and event chats.
- Tickets Play challenge boards, group invitations, attendance confirmation and private or group Moments.
- Event-specific Tocket Wrapped stories on completed linked tickets with safe text sharing.
- Activity Centre available from the notification inbox.

Android reminders use local alarms and a periodic background wallet sync. Android may delay background work due to battery or network restrictions. Force-stopping the app prevents background work until it is opened again. Native Firebase Cloud Messaging is not configured.

## Tocket Nearby status

`lib/nearby_transport.dart` defines a platform boundary for future peer discovery and message transfer. The current APK uses `UnsupportedNearbyTransport`: Bluetooth discovery, peer authentication, offline queues, relay routing, encryption key exchange and mesh synchronisation are not implemented. Chat does not simulate nearby users or delivery.

A real Android implementation still needs a consent-based native transport, authenticated peer pairing, message encryption and bounded store-and-forward behavior. iOS will need its own transport implementation.

Session refresh tokens are encrypted with Android Keystore.

## Development

Run flutter pub get and flutter run from this folder. Build with flutter build apk --release.
