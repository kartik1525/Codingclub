# Community, Core Team, and Volunteer Recruitment Architecture (Batch 15)

## 1. Community Participation Model

The BBS Coding Club separates open community participation from formal club roles:

- **Community Members**: Open participation via the official WhatsApp group. No application, administrative approval, website account, or `CommunityMember` database collection is created.
- **Permanent Club Volunteers**: Students apply to a `PERMANENT_VOLUNTEER` drive; authorized approval creates a private `VolunteerProfile` (`BBS-VOL-*`) usable across multiple events.
- **Event-Specific Volunteers**: Students apply to an `EVENT_VOLUNTEER` drive tied to a specific `Event`; approval creates an `EventVolunteerAssignment` (`assignmentSource: 'event_recruitment'`) without granting permanent volunteer status.
- **Core Team Members**: Students apply to a `CORE_TEAM` drive; approval creates a private draft `TeamMember` (`visibility: 'private'`, `publicationStatus: 'draft'`). Leadership appointments (`TeamAppointment`), public team publication, and CMS `Administrator` accounts remain separate, explicit decisions.

## 2. Models & Indexes

| Model | File | Key Indexes / Constraints |
|---|---|---|
| `RecruitmentDrive` | `server/src/models/recruitment-drive.js` | Unique `slug` (active), `{ recruitmentType, publicationStatus, recruitmentStatus }`, `{ event, recruitmentType }`; `event` required for `EVENT_VOLUNTEER`; `closesAt > opensAt`. |
| `RecruitmentReviewerAssignment` | `server/src/models/recruitment-reviewer.js` | Unique `{ drive, administrator }`, `{ administrator, isActive }`. |
| `RecruitmentApplication` | `server/src/models/recruitment-application.js` | Unique `referenceNumber` (`BBS-REC-*`), unique `{ drive, applicant.normalizedEmail }` (duplicate prevention per drive), `{ drive, status, submittedAt }`. |
| `ApplicationReview` | `server/src/models/application-review.js` | Unique `{ application, reviewer }`. |
| `VolunteerProfile` | `server/src/models/volunteer-profile.js` | Unique `volunteerCode`, unique `normalizedEmail`, unique sparse `sourceApplication`. |
| `EventVolunteerAssignment` | `server/src/models/event-volunteer-assignment.js` | Unique partial `{ event, participantEmail, responsibility }` (`status !== 'cancelled'`), allowing multiple distinct responsibilities per event. |

## 3. Configurable Forms, Lifecycle & State Machine

- **Lifecycle**: Editorial `publicationStatus` (`draft | published | archived`) is separate from server-derived availability (`deriveDriveAvailability` using `opensAt`, `closesAt`, and `recruitmentStatus`).
- **Form Versioning**: Editing `formFields` increments `formVersion`. Every submitted application stores `formVersion` and a frozen `formSnapshot`, ensuring historical applications remain readable after form edits. Dynamic fields support `short_text`, `long_text`, `number`, `single_select`, `multi_select`, `dropdown`, `checkbox`, and `url` (validated for `http:`/`https:` only; no HTML/JS).
- **Application State Machine**: `submitted` → `under_review` / `shortlisted` / `interview_scheduled` / `waitlisted` → `approved` / `rejected` / `withdrawn`. Terminal states (`approved`, `rejected`, `withdrawn`) cannot be re-transitioned.

## 4. Scoped Reviewer Authorization & Evaluation

- **Permissions**: Synchronized in `server/src/constants/permissions.js` and `admin/src/lib/permissions.js` (`recruitment:*`, `applications:*`, `volunteers:*`, `event-volunteers:*`). `VIEWER` has no access to private applicant or volunteer PII; `EDITOR` cannot make recruitment decisions.
- **Drive-Scoped Reviewers**: `resolveDriveReviewerAccess` and `getAccessibleDriveIds` enforce drive-scoped capabilities (`view`, `review`, `evaluate`, `shortlist`, `interview`, `decide`, `export`, `manage`) on the backend without granting unrestricted CMS access.
- **Evaluations**: Multiple reviewers submit independent `ApplicationReview` scores; `recalculateApplicationAggregateScore` computes the aggregate average without auto-approving or auto-rejecting.

## 5. Transactional Approval & Privacy Safeguards

- `approveRecruitmentApplication` executes inside `adminTransaction`, re-checking terminal status (`409 ALREADY_APPROVED`) and `intakeCapacity` (`409 CAPACITY_REACHED`), creating/linking `VolunteerProfile`, `EventVolunteerAssignment`, or private draft `TeamMember`, and recording `AuditLog`.
- **CSV Exports**: Bounded to 2,000 rows with explicit field allowlists, `sanitizeCsvCell` formula-injection protection (`=`, `+`, `-`, `@`, `\t`, `\r`), and `AuditLog` entries.
- **Privacy & Retention**: No government IDs, Aadhaar numbers, or passwords are collected. Duplicate-application errors never disclose whether another person's email exists. Institutional retention and purge schedules remain subject to operator approval.

## 6. Batch 15.1 Compatibility

`EventRegistration` (future Batch 15.1 internal event participant registration) remains strictly separate from `RecruitmentApplication`, `VolunteerProfile`, and `EventVolunteerAssignment`, enabling future attendance and certificate workflows to distinguish participants from volunteers.
