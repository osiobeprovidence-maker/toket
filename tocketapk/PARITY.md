# Tocket Flutter and Web Parity Checklist

The production web app is the design reference. The native app keeps its own Flutter navigation and uses the same Convex data and existing actions.

| Area | Web reference | Flutter work and status |
| --- | --- | --- |
| Shared styling | `index.css`, shared controls | Added DM Sans and Plus Jakarta Sans, Tocket color/surface/input/button/card/dialog theme, shared headers and panels. Applied to the app theme. |
| Tickets and history | `TicketsHome`, `TicketCard`, `HistoryView` | Ticket cards keep the full uploaded-ticket image in view, details have Show Ticket, View Original, Edit Ticket, delete and attendance actions. History search/year filters remain. |
| Add and import | `ImportTicketModal`, `TicketFormFields` | Attachments and manual ticket entry persist through `wallet:save`; added non-cropped image/PDF preview and remove action. Automatic OCR extraction and the web two-step import flow are not implemented in Flutter. |
| Chat and status | `ChatPage`, `StatusComposer`, `ChatDrawer` | Existing native messaging and status flows retained. Header remains Messages, Find People and Create Group. |
| People and groups | `ContactDiscovery`, `CreateGroupDrawer`, `GroupInvitePeople` | Group creation now uses a responsive native panel, searchable multi-select connections, image preview/change/remove, phone lookup/contact picker, backend loading/error handling and opens the new conversation. VCF/CSV import is not implemented. |
| Conversations | `ChatPage`, `GroupConversation` | Existing direct/group conversation screens and backend operations retained; no broad visual rebuild was made to these screens. |
| Play and event experience | `TicketsPlay`, `PlayBeta`, `SharedExperience`, challenge dialog | Existing attendance gate remains. Opening an event reuses its existing shared experience, challenge cards open a dialog with navigation/random selection, and unsaved challenge text/media drafts persist while navigating. |
| Memories and Wrapped | `SharedExperience`, `TocketWrapped`, `WrappedExports` | Existing Moments/results and Wrapped entry/export remain available. |
| Inbox | `NotificationInbox` | Merged notifications and supported activity rows, added category and read filters, mark-all, item read/delete actions, preference controls and relevant ticket/Wrapped navigation. The global bell is hidden while Inbox is open. |
| Profile and settings | `ProfileView`, `SettingsExtras`, `WalletHeaderActions` | Existing account editor, avatar, theme/time settings and admin access retained; added Activity Centre, Attendance and Organizer Studio shortcuts. |
| Responsive behavior | Web breakpoints and responsive components | Flutter uses scrollable native layouts, safe areas, keyboard-aware panels and constrained group panels. Actual-device checks across screen sizes and landscape remain outstanding. |

## Verification performed

- Dart analysis of changed Flutter files: no compile errors; existing lint/info warnings remain.
- Existing Flutter test: passed (`formats event dates and times`).
- Android release APK: built successfully as version `1.3.3+5008`.

## Remaining hands-on checks

- Install the APK and exercise signed-in ticket import, PDF/image viewing, ticket edits, attendance, inbox actions, direct/group messaging, group contact matching and challenge completion against the live account.
- Compare narrow, standard and large phones in portrait and landscape. No Android device/emulator session was available during this pass.
- Flutter OCR-based ticket field extraction and VCF/CSV contact-file import still need native implementations for closer parity with the web app.
