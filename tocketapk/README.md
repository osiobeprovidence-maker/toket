# Tocket Android

Flutter Android client connected to the production Tocket Firebase Authentication and Convex deployment.

## Install

Use the 64-bit download button on https://tocket.vercel.app/ for modern Android phones.
Older 32-bit phones can use the separate 32-bit download. The local Tocket.apk build is universal.
The testing APK uses the local debug signing key. Configure a dedicated release signing key before Google Play distribution.

## Features

- Email/password and Google sign-in, account creation and password reset.
- Shared wallet, ticket attachments and history with attendance tracking.
- Profile editing, photo upload, theme and time preferences.
- Super Admin access for the verified authorized account.
- Shared notification inbox and opt-in Android event reminders.
- Tickets, Play and Profile bottom navigation matching the web wallet.
- Tickets Play challenge boards, group invitations, attendance confirmation and private or group Moments.
- Event-specific Tocket Wrapped stories on completed linked tickets with safe text sharing.
- Activity Centre available from the notification inbox.

Android reminders use local alarms and a periodic background wallet sync. Android may delay background work due to battery or network restrictions. Force-stopping the app prevents background work until it is opened again. Native Firebase Cloud Messaging is not configured.

Session refresh tokens are encrypted with Android Keystore.

## Development

Run flutter pub get and flutter run from this folder. Build with flutter build apk --release.
