# Event Attendance and QR Check-in Architecture (Revised Batch 15.2)

## 1. Scope & Exclusions

This module implements attendance sessions, participant and volunteer eligibility, individual team-member attendance, QR check-in credentials, browser-based QR scanning, manual check-in, optional check-out, attendance corrections, and CSV exports. Certificate templates, generation, issuance, and public verification are explicitly excluded.

## 2. Models & Indexes

- **`EventAttendanceSession` (`server/src/models/event-attendance-session.js`)**: Multi-session support (`scheduled | open | closed | cancelled`), `sessionDate` (Asia/Kolkata), `opensAt`/`closesAt`, `requiresCheckOut`, `eligibleCategories` (`participant`, `permanent_volunteer`, `event_volunteer`).
- **`EventCheckInCredential` (`server/src/models/event-check-in-credential.js`)**: Stores SHA-256 `tokenHash` (unique index) and `tokenPrefix`—never plaintext secrets, emails, or participant PII. Supports expiration, revocation, rotation, and event scoping.
- **`EventAttendance` (`server/src/models/event-attendance.js`)**: Unique compound index `{ session: 1, attendeeCategory: 1, attendeeKey: 1 }` prevents duplicate check-ins per session and role while allowing multi-session attendance with a single QR credential. Records `checkedInAt`, `checkedOutAt`, `durationMinutes`, `checkInMethod` (`qr | manual`), and immutable `correctionHistory`.

## 3. Eligibility & Team-Member Identity

- **Participants**: Confirmed individual registrations and individual members of confirmed teams (each identified by stable `memberId` in `EventRegistration.participants`, so team-member replacements generate a new `memberId` and never inherit prior attendance).
- **Volunteers**: Eligible `EventVolunteerAssignment` records (`assigned | confirmed | completed`) for `permanent_volunteer` and `event_volunteer` categories.
- Pending, waitlisted, rejected, cancelled registrations and cancelled/declined volunteer assignments are excluded.

## 4. QR Scanner, Camera Requirements & Security

- `QrScannerPanel` (`admin/src/features/events/QrScannerPanel.jsx`) is lazy-loaded and uses `navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })` with browser-native `BarcodeDetector` locally—never transmitting camera frames to the backend.
- **Browser/HTTPS requirement**: Camera access requires `https://` (or `localhost` in development). Where `BarcodeDetector` or camera permissions are unavailable, organizers can enter/paste the credential token manually or use **Manual Check-in**.
- Streams are stopped automatically on unmount or camera stop.

## 5. Batch 15.1 Follow-up Fixes

- Preserved operational capacity counters (`registration.confirmedAttendeesCount`, `registration.confirmedTeamsCount`) during draft updates, snapshot creation, and revision rollbacks in `server/src/routes/admin/events.js`.
- Added stable `memberId` to `EventRegistration.participants` so team edits never transfer attendance history to replacement members.
- Live MongoDB replica-set concurrency tests and physical-device camera QR scanning remain pending until deployment credentials/hardware testing.
