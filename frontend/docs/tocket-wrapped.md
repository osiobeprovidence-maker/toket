# Tocket Wrapped

Wrapped uses linked, confirmed tickets and the existing Play, Moments, authentication and notification services. Organizers set an explicit venue-local end time in Event Studio. Existing events without an end time remain unscheduled for Wrapped until an organizer supplies one.

## Data and lifecycle

The schema changes are additive. Events gain optional end, status and revision fields, and ticket activities gain optional timestamps. The new wrappedRuns, wrappedStories and wrappedScores tables hold job state, private derived stories and aggregate inputs respectively. Existing media stays in its original storage. No destructive migration is needed. Legacy activity completions without timestamps cannot be verified and produce an unavailable recap.

The existing 15-minute cron sweeps events and schedules paginated batches after the configured end. A watchdog reschedules stalled runs. Each event revision has one run and one story per owner. Notification delivery uses the existing deduplicated inbox mechanism. Cancelled events are inaccessible. Schedule changes increment the revision, invalidating old stories. An authorized organizer can request regeneration through eventExperience:regenerateWrapped after corrections. Old revisions remain stored for recovery.

Only confirmed, non-sample linked tickets qualify. Test addresses under example.invalid and tocket-qa.invalid and demo events are excluded. Records after the end are ignored. A snapshot is unavailable if an owner has over 200 records in any scanned source or has untimed legacy ticket activity. The source scans include other events, so high-volume accounts may need a future event-specific index and backfill.

## Comparisons

Scores count distinct completed challenges and ticket activities for the same event. The crowd includes participants with at least one verified activity. At least 10 eligible participants are required. Top percentage is the ceiling of (participants with equal or higher scores / participants) × 100. The percentage beaten uses strictly lower scores divided by the number of other participants, rounded down. Ties share a rank. Memory rankings use the same cohort.

Crew totals sum verified challenge contributions and shared memories from at least two contributing members. A crew ranking requires five such groups. Multiple eligible crews are resolved by highest activity total, then stable ID. Rankings are withheld when the score set exceeds 1,000 records. The story receives only its owner's records and aggregate comparison values. Achievements use fixed thresholds for five activities, three memories, three categories, early confirmation and crew participation. Personality rules use category variety, activity and memory counts.

## Sharing and access

Story access checks the signed-in ticket owner. Media metadata is rechecked against current ownership and group membership. Media is fetched individually through existing authenticated endpoints. Sharing previews omit captions and crew details, and images are opt-in for individual cards. No public recap URL is issued. Video remains viewable in the story.

## Staging verification

1. Use a Vercel preview connected to the development Convex deployment. Confirm the deployment is the development environment.
2. In Event Studio set a future end in the venue timezone. Link real test tickets, scan them and confirm attendance.
3. Complete Play activities and add personal and group Moments. Verify another account cannot open a private memory.
4. Wait for the configured end and the next sweep. Open the completed ticket and check the inbox notification, story navigation, replay, close and sharing preview.
5. Repeat with solo participation and with two crew contributors. Verify small cohorts show the fallback. Use 10 eligible attendees and five eligible crews to verify ranks.
6. Reschedule or cancel the event and check that the old recap is inaccessible. Restore a completed schedule and verify a new revision. Verify retries do not duplicate inbox notifications.
7. Check phone and desktop layouts, reduced motion, missing media, offline recovery and image download. Keep production unchanged until approved.
