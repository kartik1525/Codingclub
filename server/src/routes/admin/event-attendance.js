import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireTrustedOrigin } from '../../middleware/authentication.js';
import { AUDIT_ACTIONS } from '../../models/audit-log.js';
import { Event } from '../../models/event.js';
import { ATTENDANCE_STATUSES, CHECK_IN_METHODS, EventAttendance } from '../../models/event-attendance.js';
import { ATTENDANCE_SESSION_STATUSES, ATTENDEE_CATEGORIES, EventAttendanceSession } from '../../models/event-attendance-session.js';
import { EventCheckInCredential } from '../../models/event-check-in-credential.js';
import { EventRegistration } from '../../models/event-registration.js';
import { EventVolunteerAssignment } from '../../models/event-volunteer-assignment.js';
import { adminTransaction } from '../../services/admin-transaction.js';
import { recordAudit } from '../../services/audit.js';
import {
  correctAttendanceRecord,
  getEligibleAttendeesForEvent,
  issueCheckInCredential,
  performCheckIn,
  performCheckOut,
} from '../../services/event-attendance.js';
import { resolveEventOrganizerAccess } from '../../services/event-registration.js';
import { buildCsv } from '../../services/recruitment.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import { validateBody } from '../../validators/auth.js';
import { isoDateSchema, localDateSchema, objectId, optionalText, paginationQuery, safeText, sanitizeSearchRegex } from '../../validators/content.js';

const createSessionBody = z.strictObject({
  title: safeText(160),
  description: optionalText(1000),
  sessionDate: localDateSchema.nullable().optional(),
  opensAt: isoDateSchema.nullable().optional(),
  closesAt: isoDateSchema.nullable().optional(),
  requiresCheckOut: z.boolean().default(false),
  eligibleCategories: z.array(z.enum(ATTENDEE_CATEGORIES)).min(1).max(5).default([...ATTENDEE_CATEGORIES]),
  status: z.enum(ATTENDANCE_SESSION_STATUSES).default('scheduled'),
});

const updateSessionBody = createSessionBody.partial();

const checkInBody = z.strictObject({
  method: z.enum(CHECK_IN_METHODS),
  token: safeText(200).optional(),
  attendeeCategory: z.enum(ATTENDEE_CATEGORIES).optional(),
  attendeeKey: safeText(140).optional(),
  registrationId: objectId.optional(),
  participantMemberId: safeText(64).optional(),
  volunteerAssignmentId: objectId.optional(),
  notes: optionalText(1000),
});

const checkOutBody = z.strictObject({
  method: z.enum(CHECK_IN_METHODS),
  token: safeText(200).optional(),
  attendeeCategory: z.enum(ATTENDEE_CATEGORIES).optional(),
  attendeeKey: safeText(140).optional(),
});

const correctBody = z.strictObject({
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  checkedOutAt: isoDateSchema.nullable().optional(),
  reason: safeText(800),
  notes: optionalText(1000),
});

const issueCredentialBody = z.strictObject({
  attendeeCategory: z.enum(ATTENDEE_CATEGORIES),
  attendeeKey: safeText(140),
  expiresAt: isoDateSchema.nullable().optional(),
  rotateExisting: z.boolean().default(false),
});

const revokeBody = z.strictObject({
  reason: optionalText(400),
});

export function adminEventAttendanceRoutes(browserAuth, origins) {
  const router = Router();
  const auth = requireAuth(browserAuth);
  const csrf = [requireTrustedOrigin(origins), browserAuth.requireSessionCsrf];

  // Bounded attendance summary
  router.get('/events/:id/attendance/summary', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'view', globalPermission: 'attendance:read' });

    const eventDoc = await Event.findOne({ _id: eventId, deletedAt: null }).select('title slug outcome registration.confirmedAttendeesCount registration.confirmedTeamsCount').lean();
    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const [sessions, uniquePresentByCat, bySession, volCount, recentCheckIns] = await Promise.all([
      EventAttendanceSession.find({ event: eventId }).sort({ sessionDate: 1, opensAt: 1 }).lean(),
      EventAttendance.aggregate([
        { $match: { event: eventDoc._id, status: 'present' } },
        { $group: { _id: { cat: '$attendeeCategory', key: '$attendeeKey' } } },
        { $group: { _id: '$_id.cat', count: { $sum: 1 } } },
      ]),
      EventAttendance.aggregate([
        { $match: { event: eventDoc._id, status: 'present' } },
        { $group: { _id: '$session', presentCount: { $sum: 1 }, checkedOutCount: { $sum: { $cond: [{ $ne: ['$checkedOutAt', null] }, 1, 0] } } } },
      ]),
      EventVolunteerAssignment.countDocuments({ event: eventId, status: { $in: ['assigned', 'confirmed', 'completed'] } }),
      EventAttendance.find({ event: eventId, status: 'present' })
        .select('attendeeName attendeeCategory teamName checkInMethod checkedInAt checkedOutAt session')
        .populate('session', 'title')
        .sort({ checkedInAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const catCounts = Object.fromEntries(uniquePresentByCat.map(r => [r._id, r.count]));
    const confirmedParticipants = eventDoc.registration?.confirmedAttendeesCount ?? 0;
    const checkedInParticipants = catCounts.participant ?? 0;
    const checkedInVolunteers = (catCounts.permanent_volunteer ?? 0) + (catCounts.event_volunteer ?? 0);
    const sessionStatsMap = Object.fromEntries(bySession.map(s => [String(s._id), s]));

    sendSuccess(res, {
      event: { _id: eventDoc._id, title: eventDoc.title, slug: eventDoc.slug, outcome: eventDoc.outcome },
      confirmedParticipants,
      confirmedTeams: eventDoc.registration?.confirmedTeamsCount ?? 0,
      eligibleVolunteers: volCount,
      checkedInParticipants,
      checkedInVolunteers,
      participantsNotCheckedIn: Math.max(0, confirmedParticipants - checkedInParticipants),
      participantAttendanceRate: confirmedParticipants > 0 ? Number(((checkedInParticipants / confirmedParticipants) * 100).toFixed(1)) : 0,
      sessions: sessions.map(s => ({
        ...s,
        presentCount: sessionStatsMap[String(s._id)]?.presentCount ?? 0,
        checkedOutCount: sessionStatsMap[String(s._id)]?.checkedOutCount ?? 0,
      })),
      recentCheckIns,
    });
  });

  // Sessions CRUD
  router.get('/events/:id/attendance/sessions', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'view', globalPermission: 'attendance:read' });
    const rows = await EventAttendanceSession.find({ event: eventId }).sort({ sessionDate: 1, opensAt: 1, createdAt: 1 }).lean();
    sendSuccess(res, rows);
  });

  router.post('/events/:id/attendance/sessions', auth, ...csrf, validateBody(createSessionBody), async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'manage', globalPermission: 'attendance:manage' });
    const ev = await Event.findOne({ _id: eventId, deletedAt: null }).select('_id slug').lean();
    if (!ev) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const created = await EventAttendanceSession.create({
      ...req.body,
      event: eventId,
      createdBy: req.auth.account._id,
      updatedBy: req.auth.account._id,
    });

    await recordAudit({
      action: AUDIT_ACTIONS.ATTENDANCE_SESSION_CREATE,
      actor: req.auth.account._id,
      targetType: 'eventAttendanceSession',
      targetId: created._id,
      requestId: req.requestId,
      summary: { slug: ev.slug },
    }).catch(() => {});

    sendSuccess(res, created.toObject(), 201);
  });

  router.patch('/attendance/sessions/:sessionId', auth, ...csrf, validateBody(updateSessionBody), async (req, res) => {
    const sessionId = objectId.parse(req.params.sessionId);
    const doc = await EventAttendanceSession.findById(sessionId);
    if (!doc) throw new ApiError(404, 'NOT_FOUND', 'Attendance session not found.');
    await resolveEventOrganizerAccess({ auth: req.auth, eventId: doc.event, capability: 'manage', globalPermission: 'attendance:manage' });

    for (const [k, v] of Object.entries(req.body)) doc.set(k, v);
    doc.updatedBy = req.auth.account._id;
    await doc.save();

    await recordAudit({
      action: AUDIT_ACTIONS.ATTENDANCE_SESSION_UPDATE,
      actor: req.auth.account._id,
      targetType: 'eventAttendanceSession',
      targetId: doc._id,
      requestId: req.requestId,
    }).catch(() => {});

    sendSuccess(res, doc.toObject());
  });

  // Eligible attendees & records
  router.get('/events/:id/attendance/eligible-attendees', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'view', globalPermission: 'attendance:read' });
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const rows = await getEligibleAttendeesForEvent(eventId, { search, category });
    sendSuccess(res, rows);
  });

  router.get('/events/:id/attendance/records', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'view', globalPermission: 'attendance:read' });

    const q = paginationQuery.extend({
      session: objectId.optional(),
      attendeeCategory: z.enum(ATTENDEE_CATEGORIES).optional(),
      status: z.enum(ATTENDANCE_STATUSES).optional(),
      checkInMethod: z.enum(CHECK_IN_METHODS).optional(),
    }).parse(req.query);

    const filter = { event: eventId };
    if (q.session) filter.session = q.session;
    if (q.attendeeCategory) filter.attendeeCategory = q.attendeeCategory;
    if (q.status) filter.status = q.status;
    if (q.checkInMethod) filter.checkInMethod = q.checkInMethod;
    if (q.search) {
      const rx = sanitizeSearchRegex(q.search);
      filter.$or = [{ attendeeName: rx }, { teamName: rx }];
    }

    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
      EventAttendance.find(filter)
        .populate('session', 'title sessionDate')
        .sort({ checkedInAt: -1 })
        .skip(skip)
        .limit(q.limit)
        .lean(),
      EventAttendance.countDocuments(filter),
    ]);
    sendPaginated(res, items, { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) });
  });

  // Check-in / Check-out / Correction
  router.post('/attendance/sessions/:sessionId/check-in', auth, ...csrf, validateBody(checkInBody), async (req, res) => {
    const sessionId = objectId.parse(req.params.sessionId);
    const sDoc = await EventAttendanceSession.findById(sessionId).select('event').lean();
    if (!sDoc) throw new ApiError(404, 'NOT_FOUND', 'Attendance session not found.');
    await resolveEventOrganizerAccess({ auth: req.auth, eventId: sDoc.event, capability: 'check-in', globalPermission: 'attendance:check-in' });

    const result = await performCheckIn({ sessionId, ...req.body, auth: req.auth, requestId: req.requestId });
    sendSuccess(res, result);
  });

  router.post('/attendance/sessions/:sessionId/check-out', auth, ...csrf, validateBody(checkOutBody), async (req, res) => {
    const sessionId = objectId.parse(req.params.sessionId);
    const sDoc = await EventAttendanceSession.findById(sessionId).select('event').lean();
    if (!sDoc) throw new ApiError(404, 'NOT_FOUND', 'Attendance session not found.');
    await resolveEventOrganizerAccess({ auth: req.auth, eventId: sDoc.event, capability: 'check-out', globalPermission: 'attendance:check-out' });

    const result = await performCheckOut({ sessionId, ...req.body, auth: req.auth, requestId: req.requestId });
    sendSuccess(res, result);
  });

  router.post('/attendance/records/:recordId/correct', auth, ...csrf, validateBody(correctBody), async (req, res) => {
    const recordId = objectId.parse(req.params.recordId);
    const rec = await EventAttendance.findById(recordId).select('event').lean();
    if (!rec) throw new ApiError(404, 'NOT_FOUND', 'Attendance record not found.');
    await resolveEventOrganizerAccess({ auth: req.auth, eventId: rec.event, capability: 'correct', globalPermission: 'attendance:correct' });

    const updated = await correctAttendanceRecord({ recordId, ...req.body, auth: req.auth, requestId: req.requestId });
    sendSuccess(res, updated);
  });

  // Check-in Credentials
  router.get('/events/:id/check-in-credentials', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'manage-credentials', globalPermission: 'attendance:manage-credentials' });
    const rows = await EventCheckInCredential.find({ event: eventId }).sort({ issuedAt: -1 }).limit(500).lean();
    sendSuccess(res, rows);
  });

  router.post('/events/:id/check-in-credentials', auth, ...csrf, validateBody(issueCredentialBody), async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'manage-credentials', globalPermission: 'attendance:manage-credentials' });
    const issued = await issueCheckInCredential({ eventId, ...req.body, auth: req.auth, requestId: req.requestId });
    sendSuccess(res, issued, 201);
  });

  router.post('/check-in-credentials/:credentialId/revoke', auth, ...csrf, validateBody(revokeBody), async (req, res) => {
    const credentialId = objectId.parse(req.params.credentialId);
    const cred = await EventCheckInCredential.findById(credentialId);
    if (!cred) throw new ApiError(404, 'NOT_FOUND', 'Credential not found.');
    await resolveEventOrganizerAccess({ auth: req.auth, eventId: cred.event, capability: 'manage-credentials', globalPermission: 'attendance:manage-credentials' });

    cred.status = 'revoked';
    cred.revokedAt = new Date();
    cred.revokedBy = req.auth.account._id;
    cred.revokeReason = req.body.reason ?? null;
    await cred.save();

    await recordAudit({
      action: AUDIT_ACTIONS.CREDENTIAL_REVOKE,
      actor: req.auth.account._id,
      targetType: 'eventCheckInCredential',
      targetId: cred._id,
      requestId: req.requestId,
      summary: { slug: cred.tokenPrefix },
    }).catch(() => {});

    sendSuccess(res, cred.toObject());
  });

  router.post('/check-in-credentials/:credentialId/rotate', auth, ...csrf, async (req, res) => {
    const credentialId = objectId.parse(req.params.credentialId);
    const cred = await EventCheckInCredential.findById(credentialId).lean();
    if (!cred) throw new ApiError(404, 'NOT_FOUND', 'Credential not found.');
    await resolveEventOrganizerAccess({ auth: req.auth, eventId: cred.event, capability: 'manage-credentials', globalPermission: 'attendance:manage-credentials' });

    const rotated = await issueCheckInCredential({
      eventId: cred.event,
      attendeeCategory: cred.attendeeCategory,
      attendeeKey: cred.attendeeKey,
      expiresAt: cred.expiresAt,
      rotateExisting: true,
      auth: req.auth,
      requestId: req.requestId,
    });
    sendSuccess(res, rotated);
  });

  // Export CSV
  router.get('/events/:id/attendance/export', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'export', globalPermission: 'attendance:export' });

    const filter = { event: eventId };
    if (typeof req.query.session === 'string' && objectId.safeParse(req.query.session).success) filter.session = req.query.session;
    if (typeof req.query.attendeeCategory === 'string' && ATTENDEE_CATEGORIES.includes(req.query.attendeeCategory)) filter.attendeeCategory = req.query.attendeeCategory;

    const rows = await EventAttendance.find(filter)
      .populate('session', 'title sessionDate')
      .sort({ checkedInAt: -1 })
      .limit(5000)
      .lean();

    await recordAudit({
      action: AUDIT_ACTIONS.ATTENDANCE_EXPORT,
      actor: req.auth.account._id,
      targetType: 'eventAttendance',
      targetId: eventId,
      requestId: req.requestId,
      summary: { sessionCount: rows.length },
    }).catch(() => {});

    const csv = buildCsv(
      [
        { key: 'sessionTitle', label: 'Session' },
        { key: 'attendeeName', label: 'Attendee Name' },
        { key: 'attendeeCategory', label: 'Category' },
        { key: 'teamName', label: 'Team Name' },
        { key: 'status', label: 'Status' },
        { key: 'checkInMethod', label: 'Check-In Method' },
        { key: 'checkedInAt', label: 'Checked In At' },
        { key: 'checkedOutAt', label: 'Checked Out At' },
        { key: 'durationMinutes', label: 'Duration (min)' },
        { key: 'correctionCount', label: 'Corrections' },
      ],
      rows.map(r => ({
        sessionTitle: r.session?.title || '',
        attendeeName: r.attendeeName,
        attendeeCategory: r.attendeeCategory,
        teamName: r.teamName || '',
        status: r.status,
        checkInMethod: r.checkInMethod,
        checkedInAt: r.checkedInAt ? new Date(r.checkedInAt).toISOString() : '',
        checkedOutAt: r.checkedOutAt ? new Date(r.checkedOutAt).toISOString() : '',
        durationMinutes: r.durationMinutes ?? '',
        correctionCount: (r.correctionHistory ?? []).length,
      })),
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="event-attendance.csv"');
    res.send(csv);
  });

  return router;
}
