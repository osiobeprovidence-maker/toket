# Tocket Android

Flutter Android client connected to the production Tocket Firebase Authentication and Convex deployment.

## Install

Install Tocket.apk on an Android device. This test build is signed with the local debug key. Configure a dedicated release signing key before distributing through Google Play.

## Features

- Email/password sign-in and registration using the existing Tocket account.
- Wallet sync, add tickets with optional image/PDF attachment, view ticket details, and remove tickets.
- Event notification inbox from the shared backend.
- Super Admin console for the verified, authorized admin email. Access is checked by Convex.
- Session refresh tokens are encrypted using Android Keystore.

## Development

Run flutter pub get and flutter run from this folder. Build with flutter build apk --release.

## Current limits

Ticket details are entered manually. Image attachments can be previewed, and PDF files can be attached. Native Android push delivery and Google sign-in are not configured in this build. The inbox uses the shared backend. Network access is required.
