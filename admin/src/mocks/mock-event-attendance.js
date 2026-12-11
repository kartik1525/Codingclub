import { AdminApiError } from '../api/api-errors.js';
import { can } from '../lib/permissions.js';
import { sanitizeCsvCell } from './mock-recruitment.js';

function atid(n) {
  return `675930000000000000${String(n).padStart(6, '0')}`;
}

export function makeInitialEventAttendanceState(oid) {
  const now = new Date().toISOString();
  const evId = oid ? oid(11) : '675900000000000000000011';
  return {
    attendanceSessions: [
      {
        _id: atid(1),
        event: evId,
        title: 'Morning Workshop Check-in',
        description: 'Main lab session check-in (fictional dev mock)',
        sessionDate: '2099-10-05',
        requiresCheckOut: true,
        eligibleCategories: ['participant', 'permanent_volunteer', 'event_volunteer'],
        status: 'open',
        createdAt: now,
      },
      {
        _id: atid(2),
        event: evId,
        title: 'Afternoon Demo Session',
        description: 'Closed historical mock session',
        sessionDate: '2099-10-05',
        requiresCheckOut: false,
        eligibleCategories: ['participant', 'permanent_volunteer', 'event_volunteer'],
        status: 'closed',
        createdAt: now,
      },
    ],
    checkInCredentials: [
      {
        _id: atid(101),
        event: evId,
        attendeeCategory: 'participant',
        attendeeKey: 'reg:675920000000000000000001:m:ananya.reg@example.edu',
        attendeeName: 'Ananya Sample (Mock)',
        tokenPrefix: 'bbs_chk_mock',
        mockToken: 'bbs_chk_mock_ananya_valid',
        status: 'active',
        expiresAt: null,
        issuedAt: now,
      },
    ],
    attendanceRecords: [
      {
        _id: atid(201),
        event: evId,
        session: { _id: atid(1), title: 'Morning Workshop Check-in', sessionDate: '2099-10-05' },
        attendeeCategory: 'permanent_volunteer',
        attendeeKey: 'vol:675910000000000000000401',
        attendeeName: 'Rohan Volunteer (Mock)',
        teamName: null,
        checkedInAt: now,
        checkedOutAt: null,
        durationMinutes: null,
        status: 'present',
        checkInMethod: 'manual',
        correctionHistory: [],
      },
    ],
  };
}

export function createMockEventAttendanceHandler(state, nextId, addAudit) {
  function assertScope(eventId, permissions, globalPerm, actorId, cap) {
    if (can(permissions, globalPerm)) return;
    const assigned = state.eventOrganizers.find(
      o => o.event === eventId && (o.administrator?._id === actorId || o.administrator === actorId) && o.isActive,
    );
    if (!assigned || (!assigned.capabilities.includes(cap) && !assigned.capabilities.includes('manage'))) {
      throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing event attendance permission.' });
    }
  }

  function getEligible(eventId, { search = '', category = '' } = {}) {
    const out = [];
    if (!category || category === 'participant') {
      const confirmedRegs = state.eventRegistrations.filter(r => r.event === eventId && r.status === 'confirmed');
      for (const r of confirmedRegs) {
        for (const p of r.participants ?? []) {
          out.push({
            attendeeCategory: 'participant',
            attendeeKey: `reg:${r._id}:m:${p.memberId || p.normalizedEmail}`,
            attendeeName: p.fullName,
            email: p.email,
            teamName: r.teamName ?? null,
            registrationId: r._id,
            referenceNumber: r.referenceNumber,
            roleLabel: r.registrationType === 'team' ? (p.isLeader ? 'Team Leader' : 'Team Member') : 'Participant',
          });
        }
      }
    }
    if (!category || category === 'permanent_volunteer' || category === 'event_volunteer') {
      const vols = state.eventVolunteers.filter(v => (v.event?._id || v.event) === eventId && ['assigned', 'confirmed', 'completed'].includes(v.status));
      for (const v of vols) {
        const cat = v.assignmentSource === 'permanent_pool' ? 'permanent_volunteer' : 'event_volunteer';
        if (category && category !== cat) continue;
        out.push({
          attendeeCategory: cat,
          attendeeKey: v.volunteerProfile?._id ? `vol:${v.volunteerProfile._id}` : `evvol:${v._id}`,
          attendeeName: v.participantName,
          email: v.participantEmail,
          teamName: null,
          volunteerAssignmentId: v._id,
          roleLabel: v.responsibility,
        });
      }
    }
    if (search) {
      const q = search.toLowerCase();
      return out.filter(i => i.attendeeName.toLowerCase().includes(q) || (i.teamName || '').toLowerCase().includes(q) || (i.referenceNumber || '').toLowerCase().includes(q));
    }
    return out;
  }

  return {
    getSummary(eventId, permissions, actorId) {
      assertScope(eventId, permissions, 'attendance:read', actorId, 'view');
      const ev = state.events.find(e => e._id === eventId);
      if (!ev) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Event not found.' });
      const sessions = state.attendanceSessions.filter(s => s.event === eventId);
      const present = state.attendanceRecords.filter(r => r.event === eventId && r.status === 'present');
      const uniqueParticipants = new Set(present.filter(r => r.attendeeCategory === 'participant').map(r => r.attendeeKey));
      const uniqueVolunteers = new Set(present.filter(r => r.attendeeCategory !== 'participant').map(r => r.attendeeKey));
      const confirmedParticipants = state.eventRegistrations.filter(r => r.event === eventId && r.status === 'confirmed').reduce((s, r) => s + r.participantCount, 0);
      const eligibleVolunteers = state.eventVolunteers.filter(v => (v.event?._id || v.event) === eventId && ['assigned', 'confirmed', 'completed'].includes(v.status)).length;
      return {
        event: { _id: ev._id, title: ev.title, slug: ev.slug, outcome: ev.outcome },
        confirmedParticipants,
        confirmedTeams: state.eventRegistrations.filter(r => r.event === eventId && r.status === 'confirmed' && r.registrationType === 'team').length,
        eligibleVolunteers,
        checkedInParticipants: uniqueParticipants.size,
        checkedInVolunteers: uniqueVolunteers.size,
        participantsNotCheckedIn: Math.max(0, confirmedParticipants - uniqueParticipants.size),
        participantAttendanceRate: confirmedParticipants > 0 ? Number(((uniqueParticipants.size / confirmedParticipants) * 100).toFixed(1)) : 0,
        sessions: sessions.map(s => ({
          ...s,
          presentCount: present.filter(r => (r.session?._id || r.session) === s._id).length,
          checkedOutCount: present.filter(r => (r.session?._id || r.session) === s._id && r.checkedOutAt).length,
        })),
        recentCheckIns: present.slice(0, 10),
      };
    },

    listSessions(eventId, permissions, actorId) {
      assertScope(eventId, permissions, 'attendance:read', actorId, 'view');
      return state.attendanceSessions.filter(s => s.event === eventId);
    },

    createSession(eventId, body, permissions, actorId, actorEmail) {
      assertScope(eventId, permissions, 'attendance:manage', actorId, 'manage');
      const created = { _id: nextId(), event: eventId, ...body, createdAt: new Date().toISOString() };
      state.attendanceSessions.push(created);
      addAudit(actorEmail, 'attendance.session.create', 'eventAttendanceSession', created._id, {});
      return created;
    },

    updateSession(sessionId, body, permissions, actorId, actorEmail) {
      const s = state.attendanceSessions.find(x => x._id === sessionId);
      if (!s) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Session not found.' });
      assertScope(s.event, permissions, 'attendance:manage', actorId, 'manage');
      Object.assign(s, body);
      addAudit(actorEmail, 'attendance.session.update', 'eventAttendanceSession', s._id, {});
      return s;
    },

    listEligible(eventId, params, permissions, actorId) {
      assertScope(eventId, permissions, 'attendance:read', actorId, 'view');
      return getEligible(eventId, params);
    },

    listRecords(eventId, params, permissions, actorId) {
      assertScope(eventId, permissions, 'attendance:read', actorId, 'view');
      let rows = state.attendanceRecords.filter(r => r.event === eventId);
      if (params.session) rows = rows.filter(r => (r.session?._id || r.session) === params.session);
      if (params.attendeeCategory) rows = rows.filter(r => r.attendeeCategory === params.attendeeCategory);
      if (params.status) rows = rows.filter(r => r.status === params.status);
      if (params.search) {
        const q = params.search.toLowerCase();
        rows = rows.filter(r => r.attendeeName.toLowerCase().includes(q) || (r.teamName || '').toLowerCase().includes(q));
      }
      return { data: rows, pagination: { page: 1, limit: 50, total: rows.length, totalPages: 1 } };
    },

    listCredentials(eventId, permissions, actorId) {
      assertScope(eventId, permissions, 'attendance:manage-credentials', actorId, 'manage-credentials');
      return state.checkInCredentials.filter(c => c.event === eventId);
    },

    issueCredential(eventId, body, permissions, actorId, actorEmail) {
      assertScope(eventId, permissions, 'attendance:manage-credentials', actorId, 'manage-credentials');
      const eligible = getEligible(eventId, { category: body.attendeeCategory });
      const target = eligible.find(e => e.attendeeKey === body.attendeeKey);
      if (!target) throw new AdminApiError({ status: 409, code: 'INELIGIBLE_ATTENDEE', message: 'Attendee is not eligible.' });
      if (body.rotateExisting) {
        state.checkInCredentials.filter(c => c.event === eventId && c.attendeeKey === body.attendeeKey && c.status === 'active').forEach(c => { c.status = 'rotated'; });
      }
      const token = `bbs_chk_mock_${nextId().slice(-8)}`;
      const cred = {
        _id: nextId(),
        event: eventId,
        attendeeCategory: body.attendeeCategory,
        attendeeKey: body.attendeeKey,
        attendeeName: target.attendeeName,
        tokenPrefix: token.slice(0, 12),
        mockToken: token,
        status: 'active',
        expiresAt: body.expiresAt || null,
        issuedAt: new Date().toISOString(),
      };
      state.checkInCredentials.unshift(cred);
      addAudit(actorEmail, 'attendance.credential.issue', 'eventCheckInCredential', cred._id, {});
      return { credential: cred, token };
    },

    revokeCredential(credentialId, body, permissions, actorId, actorEmail) {
      const c = state.checkInCredentials.find(x => x._id === credentialId);
      if (!c) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Credential not found.' });
      assertScope(c.event, permissions, 'attendance:manage-credentials', actorId, 'manage-credentials');
      c.status = 'revoked';
      c.revokeReason = body.reason || null;
      addAudit(actorEmail, 'attendance.credential.revoke', 'eventCheckInCredential', c._id, {});
      return c;
    },

    rotateCredential(credentialId, permissions, actorId, actorEmail) {
      const c = state.checkInCredentials.find(x => x._id === credentialId);
      if (!c) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Credential not found.' });
      return this.issueCredential(c.event, { attendeeCategory: c.attendeeCategory, attendeeKey: c.attendeeKey, expiresAt: c.expiresAt, rotateExisting: true }, permissions, actorId, actorEmail);
    },

    checkIn(sessionId, body, permissions, actorId, actorEmail) {
      const s = state.attendanceSessions.find(x => x._id === sessionId);
      if (!s) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Session not found.' });
      assertScope(s.event, permissions, 'attendance:check-in', actorId, 'check-in');
      const ev = state.events.find(e => e._id === s.event);
      if (ev?.outcome === 'cancelled') throw new AdminApiError({ status: 409, code: 'EVENT_CANCELLED', message: 'Cancelled event.' });
      if (s.status !== 'open') throw new AdminApiError({ status: 409, code: 'SESSION_CLOSED', message: 'Attendance session is not open.' });

      let cat = body.attendeeCategory;
      let key = body.attendeeKey;
      if (body.method === 'qr') {
        const cred = state.checkInCredentials.find(c => c.mockToken === body.token);
        if (!cred) throw new AdminApiError({ status: 404, code: 'INVALID_CREDENTIAL', message: 'Invalid QR check-in credential.' });
        if (cred.event !== s.event) throw new AdminApiError({ status: 409, code: 'WRONG_EVENT', message: 'Wrong event credential.' });
        if (cred.status === 'revoked' || cred.status === 'rotated') throw new AdminApiError({ status: 409, code: 'CREDENTIAL_REVOKED', message: 'Credential revoked.' });
        if (cred.status === 'expired' || (cred.expiresAt && new Date() > new Date(cred.expiresAt))) throw new AdminApiError({ status: 409, code: 'CREDENTIAL_EXPIRED', message: 'Credential expired.' });
        cat = cred.attendeeCategory;
        key = cred.attendeeKey;
      }

      const eligible = getEligible(s.event, { category: cat }).find(e => e.attendeeKey === key);
      if (!eligible) throw new AdminApiError({ status: 409, code: 'INELIGIBLE_ATTENDEE', message: 'Attendee is not eligible.' });

      const existing = state.attendanceRecords.find(r => (r.session?._id || r.session) === sessionId && r.attendeeCategory === cat && r.attendeeKey === key);
      if (existing) return { outcome: 'already_checked_in', record: existing };

      const record = {
        _id: nextId(),
        event: s.event,
        session: { _id: s._id, title: s.title, sessionDate: s.sessionDate },
        attendeeCategory: cat,
        attendeeKey: key,
        attendeeName: eligible.attendeeName,
        teamName: eligible.teamName,
        checkedInAt: new Date().toISOString(),
        checkedOutAt: null,
        durationMinutes: null,
        status: 'present',
        checkInMethod: body.method,
        correctionHistory: [],
      };
      state.attendanceRecords.unshift(record);
      addAudit(actorEmail, `attendance.check-in.${body.method}`, 'eventAttendance', record._id, {});
      return { outcome: 'checked_in', record };
    },

    checkOut(sessionId, body, permissions, actorId, actorEmail) {
      const s = state.attendanceSessions.find(x => x._id === sessionId);
      if (!s) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Session not found.' });
      assertScope(s.event, permissions, 'attendance:check-out', actorId, 'check-out');
      let cat = body.attendeeCategory;
      let key = body.attendeeKey;
      if (body.method === 'qr') {
        const cred = state.checkInCredentials.find(c => c.mockToken === body.token);
        if (!cred) throw new AdminApiError({ status: 404, code: 'INVALID_CREDENTIAL', message: 'Invalid QR credential.' });
        cat = cred.attendeeCategory;
        key = cred.attendeeKey;
      }
      const record = state.attendanceRecords.find(r => (r.session?._id || r.session) === sessionId && r.attendeeCategory === cat && r.attendeeKey === key);
      if (!record || record.status !== 'present') throw new AdminApiError({ status: 409, code: 'NOT_CHECKED_IN', message: 'Cannot check out before check-in.' });
      if (record.checkedOutAt) return { outcome: 'already_checked_out', record };
      record.checkedOutAt = new Date().toISOString();
      record.durationMinutes = Math.max(0, Math.round((new Date(record.checkedOutAt) - new Date(record.checkedInAt)) / 60_000));
      addAudit(actorEmail, 'attendance.check-out', 'eventAttendance', record._id, {});
      return { outcome: 'checked_out', record };
    },

    correctRecord(recordId, body, permissions, actorId, actorEmail) {
      const rec = state.attendanceRecords.find(r => r._id === recordId);
      if (!rec) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Attendance record not found.' });
      assertScope(rec.event, permissions, 'attendance:correct', actorId, 'correct');
      rec.correctionHistory.push({
        previousStatus: rec.status,
        newStatus: body.status || rec.status,
        reason: body.reason,
        correctedAt: new Date().toISOString(),
      });
      if (body.status) rec.status = body.status;
      if (body.notes !== undefined) rec.notes = body.notes;
      addAudit(actorEmail, 'attendance.correct', 'eventAttendance', rec._id, {});
      return rec;
    },

    exportCsv(eventId, permissions, actorId) {
      assertScope(eventId, permissions, 'attendance:export', actorId, 'export');
      const rows = state.attendanceRecords.filter(r => r.event === eventId);
      const headers = ['Session', 'Attendee', 'Category', 'Team', 'Status', 'Method', 'Checked In'].map(sanitizeCsvCell).join(',');
      const lines = rows.map(r => [r.session?.title || '', r.attendeeName, r.attendeeCategory, r.teamName || '', r.status, r.checkInMethod, r.checkedInAt].map(sanitizeCsvCell).join(','));
      return [headers, ...lines].join('\r\n');
    },
  };
}
