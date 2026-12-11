# Internal Event Registration & Participant Management (Batch 15.1)

## 1. Domain Separation & Event Modes

Internal event participant registration (`EventRegistration`) is strictly independent of:

- **Recruitment (`RecruitmentApplication`)**: A student does not need to be a Coding Club member, permanent volunteer, or core team member to register for an event.
- **Event Volunteers (`EventVolunteerAssignment`)**: Volunteering and participating remain separate domains so Batch 15.2 attendance/certificates can distinguish participants from volunteers.
- **Event Websites (`eventWebsiteUrl`)**: Dedicated informational websites remain independent of `registration.mode` (`internal`, `external`, `none`).

## 2. Models & Indexes

- **`Event` (`server/src/models/event.js`)**: Extended `registration` subdocument with `format` (`individual | team | both`), `minTeamSize`, `maxTeamSize`, `maxTeams`, `approvalMode` (`automatic | manual`), `waitlistEnabled`, `eligibility`, `cancellationPolicy`, `instructions`, `formVersion`, `formFields`, and atomic counters `confirmedAttendeesCount` and `confirmedTeamsCount`.
- **`EventRegistration` (`server/src/models/event-registration.js`)**: Unified individual/team registration record with non-guessable `referenceNumber` (`BBS-REG-*`), `participants` array, `participantCount`, `normalizedEmails` (unique partial index `{ event: 1, normalizedEmails: 1 }` for `status in ['pending', 'confirmed', 'waitlisted']`), frozen `formSnapshot`, `status` (`pending | confirmed | waitlisted | rejected | cancelled`), `waitlistPosition`, and `statusHistory`.
- **`EventOrganizerAssignment` (`server/src/models/event-organizer.js`)**: Unique `{ event, administrator }` scoped capabilities (`view`, `review`, `decide`, `manage`, `export`).

## 3. Capacity Semantics & Transactional Enforcement

- **Attendee Counting**: Every member of a registered team counts toward `confirmedAttendeesCount` (e.g., a team of 4 consumes 4 attendee seats and 1 team slot).
- **Reservation Policy**: Only `confirmed` registrations consume capacity. `pending`, `waitlisted`, `rejected`, and `cancelled` registrations do not consume capacity.
- **Atomic Capacity Reservation (`reserveEventCapacity`)**: Uses conditional MongoDB `Event.findOneAndUpdate` with `$expr` inside `adminTransaction` so concurrent submissions or organizer confirmations cannot oversell `maxAttendees` or `maxTeams`.
- **Waitlist & Team Integrity**: When capacity is unavailable and `waitlistEnabled` is true, registrations receive a deterministic `waitlistPosition`. Teams are never split to fill partial seats; promoting a waitlisted team requires `remainingAttendees >= participantCount`.
- **Cancellation**: Cancelling a `confirmed` registration atomically decrements `confirmedAttendeesCount` (and `confirmedTeamsCount` for teams) once. Self-service cancellation without a verified email/token mechanism remains unavailable until notification/verification infrastructure is added.

## 4. Public & Administrative Interfaces

- **Public APIs (`server/src/routes/public-event-registration.js`)**: `GET /api/v1/public/events/:slug/registration` and rate-limited `POST /api/v1/public/events/:slug/registrations`.
- **Public UI (`client/src/components/EventRegistrationModal.jsx`)**: Multi-step form with team member management, dynamic questions, review & consent step, error state preservation, and status-accurate confirmation (`confirmed` vs `pending` vs `waitlisted`).
- **Admin Workspace (`admin/src/features/events/EventParticipantsPage.jsx`)**: Capacity overview, participant/team filtering, confirm/waitlist/reject/cancel transitions, controlled team edits, scoped organizer assignment, and sanitized CSV export (`sanitizeCsvCell`).
