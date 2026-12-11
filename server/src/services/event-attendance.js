import crypto from 'node:crypto';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { Event } from '../models/event.js';
import { EventAttendance } from '../models/event-attendance.js';
import { EventAttendanceSession } from '../models/event-attendance-session.js';
import { EventCheckInCredential } from '../models/event-check-in-credential.js';
import { EventRegistration } from '../models/event-registration.js';
import { EventVolunteerAssignment } from '../models/event-volunteer-assignment.js';
import { ApiError } from '../utils/api-response.js';
import { adminTransaction } from './admin-transaction.js';
import { recordAudit } from './audit.js';

export function generateQrToken() {
  return `bbs_chk_${crypto.randomBytes(24).toString('base64url')}`;
}

export function hashQrToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function computeDurationMinutes(checkedInAt, checkedOutAt) {
  if (!checkedInAt || !checkedOutAt) return null;
  const diff = new Date(checkedOutAt).getTime() - new Date(checkedInAt).getTime();
  return diff >= 0 ? Math.round(diff / 60_000) : 0;
}

export function isSessionOpenForCheckIn(sessionDoc, eventDoc, now = new Date()) {
  if (!eventDoc || eventDoc.deletedAt || eventDoc.outcome === 'cancelled') {
    return { open: false, code: 'EVENT_CANCELLED', message: 'Check-in is disabled for cancelled events.' };
  }
  if (!sessionDoc || sessionDoc.status === 'cancelled') {
    return { open: false, code: 'SESSION_CANCELLED', message: 'This attendance session has been cancelled.' };
  }
  if (sessionDoc.status === 'closed') {
    return { open: false, code: 'SESSION_CLOSED', message: 'This attendance session is closed.' };
  }
  if (sessionDoc.opensAt && now < new Date(sessionDoc.opensAt)) {
    return { open: false, code: 'SESSION_NOT_OPEN', message: 'Check-in for this session has not opened yet.' };
  }
  if (sessionDoc.closesAt && now > new Date(sessionDoc.closesAt)) {
    return { open: false, code: 'SESSION_CLOSED', message: 'Check-in window for this session has closed.' };
  }
  if (sessionDoc.status !== 'open' && sessionDoc.status !== 'scheduled') {
    return { open: false, code: 'SESSION_CLOSED', message: 'Attendance session is not open.' };
  }
  if (sessionDoc.status === 'scheduled' && !sessionDoc.opensAt) {
    return { open: false, code: 'SESSION_NOT_OPEN', message: 'Open the attendance session before checking in attendees.' };
  }
  return { open: true };
}

export async function getEligibleAttendeesForEvent(eventId, { search = '', category = '' } = {}) {
  const [regs, vols] = await Promise.all([
    (!category || category === 'participant')
      ? EventRegistration.find({ event: eventId, status: 'confirmed' })
          .select('referenceNumber registrationType teamName participants')
          .lean()
      : [],
    (!category || category === 'permanent_volunteer' || category === 'event_volunteer')
      ? EventVolunteerAssignment.find({ event: eventId, status: { $in: ['assigned', 'confirmed', 'completed'] } })
          .select('volunteerProfile participantEmail participantName assignmentSource responsibility status')
          .lean()
      : [],
  ]);

  const list = [];
  for (const reg of regs) {
    for (const p of reg.participants ?? []) {
      const attendeeKey = `reg:${reg._id}:m:${p.memberId || p.normalizedEmail}`;
      list.push({
        attendeeCategory: 'participant',
        attendeeKey,
        attendeeName: p.fullName,
        email: p.email,
        teamName: reg.teamName ?? null,
        registrationId: String(reg._id),
        participantMemberId: p.memberId || null,
        referenceNumber: reg.referenceNumber,
        roleLabel: reg.registrationType === 'team' ? (p.isLeader ? 'Team Leader' : 'Team Member') : 'Participant',
      });
    }
  }

  for (const v of vols) {
    const cat = v.assignmentSource === 'permanent_pool' ? 'permanent_volunteer' : 'event_volunteer';
    if (category && category !== cat) continue;
    const attendeeKey = v.volunteerProfile ? `vol:${v.volunteerProfile}` : `evvol:${v._id}`;
    list.push({
      attendeeCategory: cat,
      attendeeKey,
      attendeeName: v.participantName,
      email: v.participantEmail,
      teamName: null,
      volunteerProfileId: v.volunteerProfile ? String(v.volunteerProfile) : null,
      volunteerAssignmentId: String(v._id),
      referenceNumber: null,
      roleLabel: v.responsibility,
    });
  }

  if (search) {
    const q = search.trim().toLowerCase();
    return list.filter(item =>
      item.attendeeName.toLowerCase().includes(q)
      || (item.email || '').toLowerCase().includes(q)
      || (item.teamName || '').toLowerCase().includes(q)
      || (item.referenceNumber || '').toLowerCase().includes(q)
      || (item.roleLabel || '').toLowerCase().includes(q),
    );
  }
  return list;
}

export async function verifyAttendeeEligibility({ eventId, attendeeCategory, attendeeKey, registrationId, participantMemberId, volunteerAssignmentId, session = null }) {
  if (attendeeCategory === 'participant') {
    if (!registrationId) return null;
    const reg = await EventRegistration.findOne({ _id: registrationId, event: eventId, status: 'confirmed' }).session(session).lean();
    if (!reg) return null;
    const member = (reg.participants ?? []).find(p => (p.memberId && p.memberId === participantMemberId) || `reg:${reg._id}:m:${p.memberId || p.normalizedEmail}` === attendeeKey);
    if (!member) return null;
    return {
      attendeeName: member.fullName,
      teamName: reg.teamName ?? null,
      registration: reg._id,
      participantMemberId: member.memberId || null,
    };
  }

  if (attendeeCategory === 'permanent_volunteer' || attendeeCategory === 'event_volunteer') {
    const query = volunteerAssignmentId
      ? { _id: volunteerAssignmentId, event: eventId, status: { $in: ['assigned', 'confirmed', 'completed'] } }
      : { event: eventId, status: { $in: ['assigned', 'confirmed', 'completed'] } };
    const assignments = await EventVolunteerAssignment.find(query).session(session).lean();
    const matched = assignments.find(a => (a.volunteerProfile ? `vol:${a.volunteerProfile}` : `evvol:${a._id}`) === attendeeKey);
    if (!matched) return null;
    return {
      attendeeName: matched.participantName,
      teamName: null,
      volunteerProfile: matched.volunteerProfile ?? null,
      volunteerAssignment: matched._id,
    };
  }

  return null;
}

export async function issueCheckInCredential({
  eventId, attendeeCategory, attendeeKey, expiresAt = null, auth, requestId, rotateExisting = false,
}) {
  return adminTransaction(async (session) => {
    const eventDoc = await Event.findOne({ _id: eventId, deletedAt: null }).select('_id outcome').session(session).lean();
    if (!eventDoc) throw new ApiError(404, 'NOT_FOUND', 'Event not found.');
    if (eventDoc.outcome === 'cancelled') throw new ApiError(409, 'EVENT_CANCELLED', 'Cannot issue credentials for a cancelled event.');

    const eligible = await getEligibleAttendeesForEvent(eventId, { category: attendeeCategory });
    const target = eligible.find(e => e.attendeeKey === attendeeKey);
    if (!target) {
      throw new ApiError(409, 'INELIGIBLE_ATTENDEE', 'Attendee is not eligible for check-in credentials.');
    }

    if (rotateExisting) {
      await EventCheckInCredential.updateMany(
        { event: eventId, attendeeKey, status: 'active' },
        { $set: { status: 'rotated', revokedAt: new Date(), revokedBy: auth.account._id, revokeReason: 'Rotated' } },
        { session },
      );
    } else {
      const existingActive = await EventCheckInCredential.findOne({ event: eventId, attendeeKey, status: 'active' }).session(session).lean();
      if (existingActive) {
        throw new ApiError(409, 'CREDENTIAL_EXISTS', 'An active credential already exists. Rotate the existing credential to issue a new token.');
      }
    }

    const token = generateQrToken();
    const tokenHash = hashQrToken(token);
    const cred = new EventCheckInCredential({
      event: eventId,
      attendeeCategory,
      attendeeKey,
      attendeeName: target.attendeeName,
      teamName: target.teamName ?? null,
      registration: target.registrationId ?? null,
      participantMemberId: target.participantMemberId ?? null,
      volunteerProfile: target.volunteerProfileId ?? null,
      volunteerAssignment: target.volunteerAssignmentId ?? null,
      tokenHash,
      tokenPrefix: token.slice(0, 12),
      status: 'active',
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      issuedBy: auth.account._id,
    });
    await cred.save({ session });

    await recordAudit({
      action: rotateExisting ? AUDIT_ACTIONS.CREDENTIAL_ROTATE : AUDIT_ACTIONS.CREDENTIAL_ISSUE,
      actor: auth.account._id,
      targetType: 'eventCheckInCredential',
      targetId: cred._id,
      requestId,
      summary: { contentType: attendeeCategory, slug: cred.tokenPrefix },
    }, session);

    return {
      credential: {
        _id: cred._id,
        event: cred.event,
        attendeeCategory: cred.attendeeCategory,
        attendeeKey: cred.attendeeKey,
        attendeeName: cred.attendeeName,
        tokenPrefix: cred.tokenPrefix,
        status: cred.status,
        expiresAt: cred.expiresAt,
      },
      token,
    };
  });
}

export async function performCheckIn({ sessionId, method, token, attendeeCategory, attendeeKey, registrationId, participantMemberId, volunteerAssignmentId, notes, auth, requestId }) {
  return adminTransaction(async (session) => {
    const sessionDoc = await EventAttendanceSession.findById(sessionId).session(session).lean();
    if (!sessionDoc) throw new ApiError(404, 'NOT_FOUND', 'Attendance session not found.');

    const eventDoc = await Event.findOne({ _id: sessionDoc.event, deletedAt: null }).select('_id outcome').session(session).lean();
    const availability = isSessionOpenForCheckIn(sessionDoc, eventDoc);
    if (!availability.open) {
      throw new ApiError(409, availability.code, availability.message);
    }

    let resolvedCategory = attendeeCategory;
    let resolvedKey = attendeeKey;
    let resolvedRegId = registrationId;
    let resolvedMemberId = participantMemberId;
    let resolvedVolAssignId = volunteerAssignmentId;
    let credentialId = null;

    if (method === 'qr') {
      if (!token) throw new ApiError(400, 'VALIDATION_ERROR', 'QR token is required.');
      const tokenHash = hashQrToken(token);
      const cred = await EventCheckInCredential.findOne({ tokenHash }).session(session).lean();
      if (!cred) throw new ApiError(404, 'INVALID_CREDENTIAL', 'Invalid QR check-in credential.');
      if (String(cred.event) !== String(sessionDoc.event)) {
        throw new ApiError(409, 'WRONG_EVENT', 'This QR credential belongs to a different event.');
      }
      if (cred.status === 'revoked' || cred.status === 'rotated') {
        throw new ApiError(409, 'CREDENTIAL_REVOKED', 'This QR credential has been revoked or rotated.');
      }
      if (cred.status === 'expired' || (cred.expiresAt && new Date() > new Date(cred.expiresAt))) {
        throw new ApiError(409, 'CREDENTIAL_EXPIRED', 'This QR credential has expired.');
      }
      resolvedCategory = cred.attendeeCategory;
      resolvedKey = cred.attendeeKey;
      resolvedRegId = cred.registration;
      resolvedMemberId = cred.participantMemberId;
      resolvedVolAssignId = cred.volunteerAssignment;
      credentialId = cred._id;
    }

    if (!sessionDoc.eligibleCategories.includes(resolvedCategory)) {
      throw new ApiError(403, 'INELIGIBLE_CATEGORY', `Attendee category "${resolvedCategory}" is not eligible for this session.`);
    }

    const eligibleInfo = await verifyAttendeeEligibility({
      eventId: sessionDoc.event,
      attendeeCategory: resolvedCategory,
      attendeeKey: resolvedKey,
      registrationId: resolvedRegId,
      participantMemberId: resolvedMemberId,
      volunteerAssignmentId: resolvedVolAssignId,
      session,
    });
    if (!eligibleInfo) {
      throw new ApiError(409, 'INELIGIBLE_ATTENDEE', 'Attendee registration or volunteer assignment is not currently eligible.');
    }

    const existing = await EventAttendance.findOne({
      session: sessionId,
      attendeeCategory: resolvedCategory,
      attendeeKey: resolvedKey,
    }).session(session).lean();

    if (existing) {
      return { outcome: 'already_checked_in', record: existing };
    }

    const record = new EventAttendance({
      event: sessionDoc.event,
      session: sessionId,
      attendeeCategory: resolvedCategory,
      attendeeKey: resolvedKey,
      attendeeName: eligibleInfo.attendeeName,
      teamName: eligibleInfo.teamName ?? null,
      registration: eligibleInfo.registration ?? null,
      participantMemberId: eligibleInfo.participantMemberId ?? null,
      volunteerProfile: eligibleInfo.volunteerProfile ?? null,
      volunteerAssignment: eligibleInfo.volunteerAssignment ?? null,
      credential: credentialId,
      checkedInAt: new Date(),
      status: 'present',
      checkInMethod: method,
      checkedInBy: auth.account._id,
      notes: notes?.trim() || null,
    });
    await record.save({ session });

    await recordAudit({
      action: method === 'qr' ? AUDIT_ACTIONS.ATTENDANCE_CHECK_IN_QR : AUDIT_ACTIONS.ATTENDANCE_CHECK_IN_MANUAL,
      actor: auth.account._id,
      targetType: 'eventAttendance',
      targetId: record._id,
      requestId,
      summary: { contentType: resolvedCategory },
    }, session);

    return { outcome: 'checked_in', record: record.toObject() };
  });
}

export async function performCheckOut({ sessionId, method, token, attendeeCategory, attendeeKey, auth, requestId }) {
  return adminTransaction(async (session) => {
    const sessionDoc = await EventAttendanceSession.findById(sessionId).session(session).lean();
    if (!sessionDoc) throw new ApiError(404, 'NOT_FOUND', 'Attendance session not found.');

    let resolvedCategory = attendeeCategory;
    let resolvedKey = attendeeKey;

    if (method === 'qr') {
      if (!token) throw new ApiError(400, 'VALIDATION_ERROR', 'QR token is required.');
      const cred = await EventCheckInCredential.findOne({ tokenHash: hashQrToken(token) }).session(session).lean();
      if (!cred) throw new ApiError(404, 'INVALID_CREDENTIAL', 'Invalid QR check-in credential.');
      if (String(cred.event) !== String(sessionDoc.event)) {
        throw new ApiError(409, 'WRONG_EVENT', 'This QR credential belongs to a different event.');
      }
      resolvedCategory = cred.attendeeCategory;
      resolvedKey = cred.attendeeKey;
    }

    const record = await EventAttendance.findOne({
      session: sessionId,
      attendeeCategory: resolvedCategory,
      attendeeKey: resolvedKey,
    }).session(session);

    if (!record || record.status !== 'present') {
      throw new ApiError(409, 'NOT_CHECKED_IN', 'Cannot check out before a valid present check-in.');
    }
    if (record.checkedOutAt) {
      return { outcome: 'already_checked_out', record: record.toObject() };
    }

    const now = new Date();
    record.checkedOutAt = now;
    record.durationMinutes = computeDurationMinutes(record.checkedInAt, now);
    record.checkOutMethod = method;
    record.checkedOutBy = auth.account._id;
    await record.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.ATTENDANCE_CHECK_OUT,
      actor: auth.account._id,
      targetType: 'eventAttendance',
      targetId: record._id,
      requestId,
      summary: { contentType: resolvedCategory },
    }, session);

    return { outcome: 'checked_out', record: record.toObject() };
  });
}

export async function correctAttendanceRecord({ recordId, status, checkedOutAt, reason, notes, auth, requestId }) {
  return adminTransaction(async (session) => {
    const record = await EventAttendance.findById(recordId).session(session);
    if (!record) throw new ApiError(404, 'NOT_FOUND', 'Attendance record not found.');

    const prevStatus = record.status;
    const prevOut = record.checkedOutAt;

    record.correctionHistory.push({
      previousStatus: prevStatus,
      newStatus: status ?? prevStatus,
      previousCheckedOutAt: prevOut ?? null,
      newCheckedOutAt: checkedOutAt !== undefined ? (checkedOutAt ? new Date(checkedOutAt) : null) : prevOut,
      reason: reason.trim(),
      correctedBy: auth.account._id,
      correctedAt: new Date(),
    });

    if (status) record.status = status;
    if (checkedOutAt !== undefined) {
      record.checkedOutAt = checkedOutAt ? new Date(checkedOutAt) : null;
      record.durationMinutes = computeDurationMinutes(record.checkedInAt, record.checkedOutAt);
    }
    if (notes !== undefined) record.notes = notes?.trim() || null;
    await record.save({ session });

    await recordAudit({
      action: AUDIT_ACTIONS.ATTENDANCE_CORRECT,
      actor: auth.account._id,
      targetType: 'eventAttendance',
      targetId: record._id,
      requestId,
      summary: { contentType: record.attendeeCategory },
    }, session);

    return record.toObject();
  });
}
