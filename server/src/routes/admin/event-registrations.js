import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireTrustedOrigin } from '../../middleware/authentication.js';
import { Administrator } from '../../models/administrator.js';
import { AUDIT_ACTIONS } from '../../models/audit-log.js';
import { Event } from '../../models/event.js';
import { EventOrganizerAssignment, ORGANIZER_CAPABILITIES } from '../../models/event-organizer.js';
import { EVENT_REG_STATUSES, EVENT_REG_TYPES, EventRegistration } from '../../models/event-registration.js';
import { recordAudit } from '../../services/audit.js';
import {
  deriveEventRegistrationAvailability,
  modifyEventRegistrationTeam,
  resolveEventOrganizerAccess,
  transitionEventRegistrationStatus,
} from '../../services/event-registration.js';
import { buildCsv } from '../../services/recruitment.js';
import { ApiError, sendPaginated, sendSuccess } from '../../utils/api-response.js';
import { validateBody } from '../../validators/auth.js';
import { objectId, optionalText, paginationQuery, safeText, sanitizeSearchRegex } from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const statusBody = z.strictObject({
  status: z.enum(['confirmed', 'waitlisted', 'rejected', 'cancelled']),
  reason: optionalText(1000),
});

const organizerBody = z.strictObject({
  administrator: objectId,
  roleLabel: optionalText(80),
  capabilities: z.array(z.enum(ORGANIZER_CAPABILITIES)).min(1).max(8),
  isActive: z.boolean().default(true),
});

const teamUpdateBody = z.strictObject({
  teamName: safeText(140).optional(),
  participants: z.array(z.strictObject({
    fullName: safeText(140),
    email: z.string().trim().email().max(180),
    phone: optionalText(24),
    institution: optionalText(180),
    rollNumber: optionalText(60),
    course: optionalText(100),
    branch: optionalText(100),
    academicYear: optionalText(40),
    isLeader: z.boolean().optional(),
  })).min(1).max(20).optional(),
});

export function adminEventRegistrationRoutes(browserAuth, origins) {
  const router = Router();
  const auth = requireAuth(browserAuth);
  const csrf = [requireTrustedOrigin(origins), browserAuth.requireSessionCsrf];
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/events/:id/registrations', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'view', globalPermission: 'event-registrations:read' });

    const q = paginationQuery.extend({
      status: z.enum(EVENT_REG_STATUSES).optional(),
      registrationType: z.enum(EVENT_REG_TYPES).optional(),
    }).parse(req.query);

    const eventDoc = await Event.findOne({ _id: eventId, deletedAt: null }).select('title slug registration outcome schedule').lean();
    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const filter = { event: eventId };
    if (q.status) filter.status = q.status;
    if (q.registrationType) filter.registrationType = q.registrationType;
    if (q.search) {
      const rx = sanitizeSearchRegex(q.search);
      filter.$or = [{ referenceNumber: rx }, { teamName: rx }, { 'participants.fullName': rx }, { 'participants.email': rx }];
    }

    const skip = (q.page - 1) * q.limit;
    const [items, total, counts] = await Promise.all([
      EventRegistration.find(filter).sort({ waitlistPosition: 1, submittedAt: -1 }).skip(skip).limit(q.limit).lean(),
      EventRegistration.countDocuments(filter),
      EventRegistration.aggregate([{ $match: { event: eventDoc._id } }, { $group: { _id: '$status', count: { $sum: 1 }, attendees: { $sum: '$participantCount' } } }]),
    ]);

    const availability = deriveEventRegistrationAvailability(eventDoc);
    sendPaginated(res, items, {
      page: q.page,
      limit: q.limit,
      total,
      totalPages: Math.ceil(total / q.limit),
      summary: {
        confirmedAttendeesCount: eventDoc.registration?.confirmedAttendeesCount ?? 0,
        confirmedTeamsCount: eventDoc.registration?.confirmedTeamsCount ?? 0,
        maxAttendees: eventDoc.registration?.maxAttendees ?? null,
        maxTeams: eventDoc.registration?.maxTeams ?? null,
        byStatus: Object.fromEntries(counts.map(c => [c._id, { count: c.count, attendees: c.attendees }])),
        ...availability,
      },
    });
  });

  router.get('/events/:id/registrations/export', auth, async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    await resolveEventOrganizerAccess({ auth: req.auth, eventId, capability: 'export', globalPermission: 'event-registrations:export' });

    const filter = { event: eventId };
    if (typeof req.query.status === 'string' && EVENT_REG_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const regs = await EventRegistration.find(filter).sort({ submittedAt: -1 }).limit(2000).lean();
    const flatRows = [];
    for (const r of regs) {
      for (const p of r.participants ?? []) {
        flatRows.push({
          referenceNumber: r.referenceNumber,
          registrationType: r.registrationType,
          teamName: r.teamName || '',
          status: r.status,
          fullName: p.fullName,
          email: p.email,
          institution: p.institution || '',
          course: p.course || '',
          branch: p.branch || '',
          academicYear: p.academicYear || '',
          isLeader: p.isLeader ? 'Yes' : 'No',
          submittedAt: r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
        });
      }
    }

    await recordAudit({
      action: AUDIT_ACTIONS.EVENT_REG_EXPORT,
      actor: req.auth.account._id,
      targetType: 'eventRegistration',
      targetId: eventId,
      requestId: req.requestId,
      summary: { sessionCount: flatRows.length },
    }).catch(() => {});

    const csv = buildCsv(
      [
        { key: 'referenceNumber', label: 'Reference' },
        { key: 'registrationType', label: 'Format' },
        { key: 'teamName', label: 'Team Name' },
        { key: 'status', label: 'Status' },
        { key: 'fullName', label: 'Participant Name' },
        { key: 'email', label: 'Email' },
        { key: 'institution', label: 'Institution' },
        { key: 'course', label: 'Course' },
        { key: 'branch', label: 'Branch' },
        { key: 'academicYear', label: 'Academic Year' },
        { key: 'isLeader', label: 'Team Leader' },
        { key: 'submittedAt', label: 'Submitted At' },
      ],
      flatRows,
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="event-participants.csv"');
    res.send(csv);
  });

  router.post('/event-registrations/:regId/status', auth, ...csrf, validateBody(statusBody), async (req, res) => {
    const regId = objectId.parse(req.params.regId);
    const existing = await EventRegistration.findById(regId).select('event').lean();
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Registration not found.');

    await resolveEventOrganizerAccess({
      auth: req.auth,
      eventId: existing.event,
      capability: 'decide',
      globalPermission: 'event-registrations:decide',
    });

    const updated = await transitionEventRegistrationStatus({
      registrationId: regId,
      toStatus: req.body.status,
      auth: req.auth,
      requestId: req.requestId,
      reason: req.body.reason,
    });
    sendSuccess(res, updated);
  });

  router.patch('/event-registrations/:regId/team', auth, ...csrf, validateBody(teamUpdateBody), async (req, res) => {
    const regId = objectId.parse(req.params.regId);
    const existing = await EventRegistration.findById(regId).select('event').lean();
    if (!existing) throw new ApiError(404, 'NOT_FOUND', 'Registration not found.');

    await resolveEventOrganizerAccess({
      auth: req.auth,
      eventId: existing.event,
      capability: 'manage',
      globalPermission: 'event-registrations:manage',
    });

    const updated = await modifyEventRegistrationTeam({
      registrationId: regId,
      body: req.body,
      auth: req.auth,
      requestId: req.requestId,
    });
    sendSuccess(res, updated);
  });

  router.get('/events/:id/organizers', ...guards.read('events:read'), async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    const rows = await EventOrganizerAssignment.find({ event: eventId })
      .populate('administrator', 'fullName email role status')
      .lean();
    sendSuccess(res, rows);
  });

  router.post('/events/:id/organizers', ...guards.mutate('events:assign-organizers', organizerBody), async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    const [eventDoc, admin] = await Promise.all([
      Event.findOne({ _id: eventId, deletedAt: null }).select('_id slug').lean(),
      Administrator.findOne({ _id: req.body.administrator, status: 'active' }).select('_id fullName email role').lean(),
    ]);
    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');
    if (!admin) throw new ApiError(404, 'NOT_FOUND', 'Active administrator not found.');

    const assignment = await EventOrganizerAssignment.findOneAndUpdate(
      { event: eventId, administrator: req.body.administrator },
      {
        $set: {
          roleLabel: req.body.roleLabel ?? null,
          capabilities: req.body.capabilities,
          isActive: req.body.isActive,
          assignedBy: req.auth.account._id,
        },
      },
      { upsert: true, new: true, runValidators: true },
    ).populate('administrator', 'fullName email role status').lean();

    await recordAudit({
      action: AUDIT_ACTIONS.EVENT_ORGANIZER_ASSIGN,
      actor: req.auth.account._id,
      targetType: 'content',
      targetId: eventId,
      requestId: req.requestId,
      summary: { slug: eventDoc.slug },
    }).catch(() => {});

    sendSuccess(res, assignment, 201);
  });

  router.delete('/events/:id/organizers/:assignmentId', ...guards.mutate('events:assign-organizers'), async (req, res) => {
    const eventId = objectId.parse(req.params.id);
    const assignmentId = objectId.parse(req.params.assignmentId);
    const removed = await EventOrganizerAssignment.findOneAndDelete({ _id: assignmentId, event: eventId }).lean();
    if (!removed) throw new ApiError(404, 'NOT_FOUND', 'Organizer assignment not found.');
    sendSuccess(res, { removed: true });
  });

  return router;
}
