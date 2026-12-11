import crypto from 'node:crypto';
import { hasPermission } from '../constants/permissions.js';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { Event } from '../models/event.js';
import { EventOrganizerAssignment } from '../models/event-organizer.js';
import { EventRegistration } from '../models/event-registration.js';
import { ApiError } from '../utils/api-response.js';
import { adminTransaction } from './admin-transaction.js';
import { recordAudit } from './audit.js';
import { getEventTemporalState } from './event-schedule.js';
import { validateCustomAnswers } from './recruitment.js';

export const ALLOWED_REG_TRANSITIONS = {
  pending: ['confirmed', 'waitlisted', 'rejected', 'cancelled'],
  waitlisted: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['cancelled'],
  rejected: [],
  cancelled: [],
};

export function generateRegistrationReference() {
  return `BBS-REG-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function deriveEventRegistrationAvailability(eventDoc, now = new Date()) {
  const snap = eventDoc?.publishedRevision?.snapshot ?? eventDoc;
  const reg = snap?.registration ?? {};
  const mode = reg.mode ?? 'none';

  if (snap?.outcome === 'cancelled') {
    return { availabilityState: 'cancelled', isAcceptingRegistrations: false, isWaitlistOnly: false, remainingAttendees: 0, remainingTeams: 0 };
  }
  if (mode === 'external') {
    return { availabilityState: 'external', isAcceptingRegistrations: Boolean(reg.enabled), isWaitlistOnly: false, remainingAttendees: null, remainingTeams: null };
  }
  if (mode !== 'internal' || !reg.enabled) {
    return { availabilityState: 'disabled', isAcceptingRegistrations: false, isWaitlistOnly: false, remainingAttendees: 0, remainingTeams: 0 };
  }

  const temporalState = getEventTemporalState(snap?.schedule, now);
  if (temporalState === 'elapsed') {
    return { availabilityState: 'closed', isAcceptingRegistrations: false, isWaitlistOnly: false, remainingAttendees: 0, remainingTeams: 0 };
  }

  const opensAt = reg.opensAt ? new Date(reg.opensAt) : null;
  const closesAt = reg.closesAt ? new Date(reg.closesAt) : null;
  if (opensAt && now < opensAt) {
    return { availabilityState: 'not_yet_open', isAcceptingRegistrations: false, isWaitlistOnly: false, remainingAttendees: null, remainingTeams: null };
  }
  if (closesAt && now > closesAt) {
    return { availabilityState: 'closed', isAcceptingRegistrations: false, isWaitlistOnly: false, remainingAttendees: 0, remainingTeams: 0 };
  }

  const confirmedAttendees = Number(eventDoc?.registration?.confirmedAttendeesCount ?? 0);
  const confirmedTeams = Number(eventDoc?.registration?.confirmedTeamsCount ?? 0);
  const maxAttendees = reg.maxAttendees != null ? Number(reg.maxAttendees) : null;
  const maxTeams = reg.maxTeams != null ? Number(reg.maxTeams) : null;

  const remainingAttendees = maxAttendees != null ? Math.max(0, maxAttendees - confirmedAttendees) : null;
  const remainingTeams = maxTeams != null ? Math.max(0, maxTeams - confirmedTeams) : null;

  const minSeatsNeeded = reg.format === 'team' ? Number(reg.minTeamSize ?? 2) : 1;
  const attendeeFull = remainingAttendees != null && remainingAttendees < minSeatsNeeded;
  const teamFull = reg.format === 'team' && remainingTeams != null && remainingTeams < 1;

  if (attendeeFull || teamFull) {
    if (reg.waitlistEnabled) {
      return { availabilityState: 'waitlist_open', isAcceptingRegistrations: true, isWaitlistOnly: true, remainingAttendees, remainingTeams };
    }
    return { availabilityState: 'capacity_reached', isAcceptingRegistrations: false, isWaitlistOnly: false, remainingAttendees, remainingTeams };
  }

  return { availabilityState: 'open', isAcceptingRegistrations: true, isWaitlistOnly: false, remainingAttendees, remainingTeams };
}

export function validateRegistrationSubmission(regConfig, body) {
  const format = regConfig.format ?? 'individual';
  const regType = body.registrationType;

  if (format === 'individual' && regType !== 'individual') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'This event only accepts individual registrations.');
  }
  if (format === 'team' && regType !== 'team') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'This event only accepts team registrations.');
  }

  const participants = Array.isArray(body.participants) ? body.participants : [];
  if (regType === 'individual' && participants.length !== 1) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Individual registration requires exactly one participant.');
  }
  if (regType === 'team') {
    if (!body.teamName?.trim()) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Team name is required for team registrations.');
    }
    const minS = Number(regConfig.minTeamSize ?? 2);
    const maxS = Number(regConfig.maxTeamSize ?? 4);
    if (participants.length < minS || participants.length > maxS) {
      throw new ApiError(400, 'VALIDATION_ERROR', `Team size must be between ${minS} and ${maxS} members.`);
    }
  }

  const fields = regConfig.formFields ?? [];
  const individualFields = fields.filter(f => f.scope !== 'team');
  const teamFields = fields.filter(f => f.scope === 'team' || f.scope === 'both');

  const seenEmails = new Set();
  const normalizedParticipants = participants.map((p, idx) => {
    const email = String(p.email || '').trim().toLowerCase();
    if (!email) throw new ApiError(400, 'VALIDATION_ERROR', `Participant #${idx + 1} email is required.`);
    if (seenEmails.has(email)) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Duplicate participant email within the same registration.');
    }
    seenEmails.add(email);
    return {
      memberId: p.memberId || crypto.randomUUID(),
      fullName: String(p.fullName || '').trim(),
      email,
      normalizedEmail: email,
      phone: p.phone?.trim() || null,
      institution: p.institution?.trim() || null,
      rollNumber: p.rollNumber?.trim() || null,
      course: p.course?.trim() || null,
      branch: p.branch?.trim() || null,
      academicYear: p.academicYear?.trim() || null,
      isLeader: regType === 'team' ? (idx === 0 || Boolean(p.isLeader)) : true,
      customAnswers: validateCustomAnswers(individualFields, p.customAnswers),
    };
  });

  const teamCustomAnswers = regType === 'team' ? validateCustomAnswers(teamFields, body.teamCustomAnswers) : {};

  return {
    registrationType: regType,
    teamName: regType === 'team' ? body.teamName.trim() : null,
    participants: normalizedParticipants,
    participantCount: normalizedParticipants.length,
    normalizedEmails: [...seenEmails],
    teamCustomAnswers,
  };
}

export async function reserveEventCapacity({ eventId, participantCount, isTeam, session }) {
  const exprAnd = [];
  exprAnd.push({
    $or: [
      { $eq: ['$registration.maxAttendees', null] },
      { $lte: [{ $add: [{ $ifNull: ['$registration.confirmedAttendeesCount', 0] }, participantCount] }, '$registration.maxAttendees'] },
    ],
  });
  if (isTeam) {
    exprAnd.push({
      $or: [
        { $eq: ['$registration.maxTeams', null] },
        { $lte: [{ $add: [{ $ifNull: ['$registration.confirmedTeamsCount', 0] }, 1] }, '$registration.maxTeams'] },
      ],
    });
  }

  return Event.findOneAndUpdate(
    { _id: eventId, deletedAt: null, $expr: { $and: exprAnd } },
    {
      $inc: {
        'registration.confirmedAttendeesCount': participantCount,
        ...(isTeam ? { 'registration.confirmedTeamsCount': 1 } : {}),
      },
    },
    { new: true, session },
  );
}

export async function releaseEventCapacity({ eventId, participantCount, isTeam, session }) {
  return Event.updateOne(
    { _id: eventId },
    [
      {
        $set: {
          'registration.confirmedAttendeesCount': {
            $max: [0, { $subtract: [{ $ifNull: ['$registration.confirmedAttendeesCount', 0] }, participantCount] }],
          },
          ...(isTeam ? {
            'registration.confirmedTeamsCount': {
              $max: [0, { $subtract: [{ $ifNull: ['$registration.confirmedTeamsCount', 0] }, 1] }],
            },
          } : {}),
        },
      },
    ],
    { session },
  );
}

export async function submitInternalEventRegistration({ eventSlug, body, requestId }) {
  return adminTransaction(async (session) => {
    const eventDoc = await Event.findOne({
      slug: eventSlug,
      publicationStatus: 'published',
      deletedAt: null,
      publishedRevision: { $ne: null },
    })
      .populate('publishedRevision', 'snapshot')
      .session(session);

    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    const snap = eventDoc.publishedRevision?.snapshot;
    const regConfig = snap?.registration ?? {};
    if (regConfig.mode !== 'internal' || !regConfig.enabled) {
      throw new ApiError(409, 'REGISTRATION_UNAVAILABLE', 'Internal registration is not active for this event.');
    }

    const availability = deriveEventRegistrationAvailability(eventDoc);
    if (!availability.isAcceptingRegistrations) {
      throw new ApiError(409, 'REGISTRATION_UNAVAILABLE', `Registration is unavailable (${availability.availabilityState}).`);
    }

    const validated = validateRegistrationSubmission(regConfig, body);

    const existingDup = await EventRegistration.findOne({
      event: eventDoc._id,
      normalizedEmails: { $in: validated.normalizedEmails },
      status: { $in: ['pending', 'confirmed', 'waitlisted'] },
    }).select('_id').session(session).lean();

    if (existingDup) {
      throw new ApiError(409, 'DUPLICATE_REGISTRATION', 'One or more participants are already registered for this event.');
    }

    const approvalMode = regConfig.approvalMode ?? 'automatic';
    let initialStatus = 'pending';
    let waitlistPosition = null;

    if (approvalMode === 'automatic') {
      const reserved = await reserveEventCapacity({
        eventId: eventDoc._id,
        participantCount: validated.participantCount,
        isTeam: validated.registrationType === 'team',
        session,
      });
      if (reserved) {
        initialStatus = 'confirmed';
      } else if (regConfig.waitlistEnabled) {
        const lastWait = await EventRegistration.findOne({ event: eventDoc._id, status: 'waitlisted' })
          .sort({ waitlistPosition: -1 })
          .select('waitlistPosition')
          .session(session)
          .lean();
        waitlistPosition = (lastWait?.waitlistPosition ?? 0) + 1;
        initialStatus = 'waitlisted';
      } else {
        throw new ApiError(409, 'CAPACITY_REACHED', 'Event registration capacity has been reached.');
      }
    }

    const referenceNumber = generateRegistrationReference();
    const doc = new EventRegistration({
      referenceNumber,
      event: eventDoc._id,
      registrationType: validated.registrationType,
      teamName: validated.teamName,
      participants: validated.participants,
      participantCount: validated.participantCount,
      normalizedEmails: validated.normalizedEmails,
      teamCustomAnswers: validated.teamCustomAnswers,
      formVersion: regConfig.formVersion ?? 1,
      formSnapshot: regConfig.formFields ?? [],
      consentAcknowledged: true,
      status: initialStatus,
      waitlistPosition,
      statusHistory: [{
        fromStatus: null,
        toStatus: initialStatus,
        actor: null,
        actorType: 'system',
        changedAt: new Date(),
        reason: initialStatus === 'confirmed' ? 'Automatic confirmation' : initialStatus === 'waitlisted' ? 'Added to waitlist' : 'Pending organizer review',
      }],
    });
    await doc.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.EVENT_REG_SUBMIT,
      actor: null,
      targetType: 'eventRegistration',
      targetId: doc._id,
      requestId,
      summary: { contentType: validated.registrationType, slug: referenceNumber },
    }, session);

    return {
      referenceNumber,
      eventTitle: snap.title,
      registrationType: validated.registrationType,
      teamName: validated.teamName,
      participantCount: validated.participantCount,
      status: initialStatus,
      waitlistPosition,
      submittedAt: doc.submittedAt,
    };
  });
}

export async function transitionEventRegistrationStatus({ registrationId, toStatus, auth, requestId, reason }) {
  return adminTransaction(async (session) => {
    const reg = await EventRegistration.findById(registrationId).session(session);
    if (!reg) throw new ApiError(404, 'NOT_FOUND', 'Registration not found.');

    const fromStatus = reg.status;
    const allowed = ALLOWED_REG_TRANSITIONS[fromStatus] ?? [];
    if (!allowed.includes(toStatus)) {
      throw new ApiError(409, 'INVALID_STATUS_TRANSITION', `Cannot transition registration from "${fromStatus}" to "${toStatus}".`);
    }

    const isTeam = reg.registrationType === 'team';

    if (toStatus === 'confirmed') {
      const reserved = await reserveEventCapacity({
        eventId: reg.event,
        participantCount: reg.participantCount,
        isTeam,
        session,
      });
      if (!reserved) {
        throw new ApiError(409, 'CAPACITY_REACHED', 'Cannot confirm registration: event capacity reached.');
      }
      reg.waitlistPosition = null;
    } else if (toStatus === 'waitlisted' && fromStatus !== 'waitlisted') {
      const lastWait = await EventRegistration.findOne({ event: reg.event, status: 'waitlisted' })
        .sort({ waitlistPosition: -1 })
        .select('waitlistPosition')
        .session(session)
        .lean();
      reg.waitlistPosition = (lastWait?.waitlistPosition ?? 0) + 1;
    } else if (fromStatus === 'confirmed' && toStatus === 'cancelled') {
      await releaseEventCapacity({
        eventId: reg.event,
        participantCount: reg.participantCount,
        isTeam,
        session,
      });
    }

    reg.status = toStatus;
    if (['confirmed', 'rejected', 'cancelled'].includes(toStatus)) {
      reg.decision = {
        decidedBy: auth.account._id,
        decidedAt: new Date(),
        outcome: toStatus,
        reason: reason?.trim() || null,
      };
    }
    reg.statusHistory.push({
      fromStatus,
      toStatus,
      actor: auth.account._id,
      actorType: 'admin',
      changedAt: new Date(),
      reason: reason?.trim() || null,
    });
    await reg.save({ session });

    const auditActionMap = {
      confirmed: AUDIT_ACTIONS.EVENT_REG_CONFIRM,
      waitlisted: AUDIT_ACTIONS.EVENT_REG_WAITLIST,
      rejected: AUDIT_ACTIONS.EVENT_REG_REJECT,
      cancelled: AUDIT_ACTIONS.EVENT_REG_CANCEL,
    };
    await recordAudit({
      action: auditActionMap[toStatus] ?? AUDIT_ACTIONS.EVENT_REG_CONFIRM,
      actor: auth.account._id,
      targetType: 'eventRegistration',
      targetId: reg._id,
      requestId,
      summary: { slug: reg.referenceNumber },
    }, session);

    return reg.toObject();
  });
}

export async function modifyEventRegistrationTeam({ registrationId, body, auth, requestId }) {
  return adminTransaction(async (session) => {
    const reg = await EventRegistration.findById(registrationId).session(session);
    if (!reg) throw new ApiError(404, 'NOT_FOUND', 'Registration not found.');
    if (reg.registrationType !== 'team') {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Only team registrations can be modified.');
    }
    if (['rejected', 'cancelled'].includes(reg.status)) {
      throw new ApiError(409, 'INVALID_STATUS_TRANSITION', 'Cannot modify a finalized registration.');
    }

    const eventDoc = await Event.findById(reg.event).session(session);
    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');

    if (body.teamName !== undefined) reg.teamName = body.teamName.trim();

    if (body.participants) {
      const regConfig = eventDoc.registration ?? {};
      const prevByEmail = new Map((reg.participants ?? []).map(p => [p.normalizedEmail, p.memberId]));
      const incomingWithIds = body.participants.map(p => {
        const em = String(p.email || '').trim().toLowerCase();
        return { ...p, memberId: prevByEmail.get(em) || crypto.randomUUID() };
      });
      const validated = validateRegistrationSubmission(regConfig, {
        registrationType: 'team',
        teamName: reg.teamName,
        participants: incomingWithIds,
        teamCustomAnswers: reg.teamCustomAnswers,
      });

      const dup = await EventRegistration.findOne({
        _id: { $ne: reg._id },
        event: reg.event,
        normalizedEmails: { $in: validated.normalizedEmails },
        status: { $in: ['pending', 'confirmed', 'waitlisted'] },
      }).select('_id').session(session).lean();
      if (dup) {
        throw new ApiError(409, 'DUPLICATE_REGISTRATION', 'A team member is already registered for this event.');
      }

      const delta = validated.participantCount - reg.participantCount;
      if (reg.status === 'confirmed' && delta > 0) {
        const reserved = await reserveEventCapacity({ eventId: reg.event, participantCount: delta, isTeam: false, session });
        if (!reserved) throw new ApiError(409, 'CAPACITY_REACHED', 'Insufficient remaining attendee capacity to add team members.');
      } else if (reg.status === 'confirmed' && delta < 0) {
        await releaseEventCapacity({ eventId: reg.event, participantCount: Math.abs(delta), isTeam: false, session });
      }

      reg.participants = validated.participants;
      reg.participantCount = validated.participantCount;
      reg.normalizedEmails = validated.normalizedEmails;
    }

    reg.statusHistory.push({
      fromStatus: reg.status,
      toStatus: reg.status,
      actor: auth.account._id,
      actorType: 'admin',
      changedAt: new Date(),
      reason: 'Team details updated by organizer',
    });
    await reg.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.EVENT_REG_TEAM_UPDATE,
      actor: auth.account._id,
      targetType: 'eventRegistration',
      targetId: reg._id,
      requestId,
      summary: { slug: reg.referenceNumber },
    }, session);

    return reg.toObject();
  });
}

export async function resolveEventOrganizerAccess({ auth, eventId, capability, globalPermission }) {
  if (hasPermission(auth.account.role, globalPermission)) {
    return { scope: 'global', assignment: null };
  }
  const assignment = await EventOrganizerAssignment.findOne({
    event: eventId,
    administrator: auth.account._id,
    isActive: true,
  }).lean();
  if (!assignment || (!assignment.capabilities.includes(capability) && !assignment.capabilities.includes('manage'))) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have organizer permission for this event.');
  }
  return { scope: 'event', assignment };
}
