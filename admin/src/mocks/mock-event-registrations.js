import { AdminApiError } from '../api/api-errors.js';
import { can } from '../lib/permissions.js';
import { sanitizeCsvCell } from './mock-recruitment.js';

function evoid(n) {
  return `675920000000000000${String(n).padStart(6, '0')}`;
}

export function makeInitialEventRegistrationState(oid) {
  const now = new Date().toISOString();
  return {
    eventRegistrations: [
      {
        _id: evoid(1),
        referenceNumber: 'BBS-REG-SAMPLE01',
        event: oid ? oid(11) : '675900000000000000000011',
        registrationType: 'individual',
        teamName: null,
        participants: [
          {
            fullName: 'Ananya Sample (Mock)',
            email: 'ananya.reg@example.edu',
            normalizedEmail: 'ananya.reg@example.edu',
            institution: 'BBS College of Engineering',
            course: 'B.Tech',
            branch: 'CSE',
            academicYear: '2nd Year',
            isLeader: true,
          },
        ],
        participantCount: 1,
        normalizedEmails: ['ananya.reg@example.edu'],
        status: 'confirmed',
        waitlistPosition: null,
        statusHistory: [{ fromStatus: null, toStatus: 'confirmed', changedAt: now, reason: 'Automatic confirmation' }],
        submittedAt: now,
      },
      {
        _id: evoid(2),
        referenceNumber: 'BBS-REG-SAMPLE02',
        event: oid ? oid(11) : '675900000000000000000011',
        registrationType: 'team',
        teamName: 'Team Binary (Mock)',
        participants: [
          { fullName: 'Vikram Lead (Mock)', email: 'vikram.reg@example.edu', normalizedEmail: 'vikram.reg@example.edu', isLeader: true, institution: 'BBS' },
          { fullName: 'Neha Member (Mock)', email: 'neha.reg@example.edu', normalizedEmail: 'neha.reg@example.edu', isLeader: false, institution: 'BBS' },
        ],
        participantCount: 2,
        normalizedEmails: ['vikram.reg@example.edu', 'neha.reg@example.edu'],
        status: 'pending',
        waitlistPosition: null,
        statusHistory: [{ fromStatus: null, toStatus: 'pending', changedAt: now, reason: 'Pending organizer review' }],
        submittedAt: now,
      },
    ],
    eventOrganizers: [
      {
        _id: evoid(101),
        event: oid ? oid(11) : '675900000000000000000011',
        administrator: { _id: 'mock-admin-1', fullName: 'Sample Super Admin', email: 'superadmin@example.edu', role: 'SUPER_ADMIN' },
        roleLabel: 'Lead Event Organizer',
        capabilities: ['view', 'review', 'decide', 'manage', 'export'],
        isActive: true,
      },
    ],
  };
}

export function createMockEventRegistrationHandler(state, nextId, addAudit) {
  function assertOrganizerScope(eventId, permissions, globalPerm, actorId, cap) {
    if (can(permissions, globalPerm)) return;
    const assigned = state.eventOrganizers.find(
      o => o.event === eventId && (o.administrator?._id === actorId || o.administrator === actorId) && o.isActive,
    );
    if (!assigned || (!assigned.capabilities.includes(cap) && !assigned.capabilities.includes('manage'))) {
      throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing event organizer permission.' });
    }
  }

  return {
    listEventRegistrations(eventId, params = {}, permissions = [], actorId = 'mock-admin-1') {
      assertOrganizerScope(eventId, permissions, 'event-registrations:read', actorId, 'view');
      const ev = state.events.find(e => e._id === eventId);
      if (!ev) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Event not found.' });
      let rows = state.eventRegistrations.filter(r => r.event === eventId);
      if (params.status) rows = rows.filter(r => r.status === params.status);
      if (params.registrationType) rows = rows.filter(r => r.registrationType === params.registrationType);
      if (params.search) {
        const q = String(params.search).toLowerCase();
        rows = rows.filter(r =>
          r.referenceNumber.toLowerCase().includes(q)
          || (r.teamName || '').toLowerCase().includes(q)
          || r.participants.some(p => p.fullName.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)),
        );
      }
      const confirmedRegs = state.eventRegistrations.filter(r => r.event === eventId && r.status === 'confirmed');
      const confirmedAttendeesCount = confirmedRegs.reduce((s, r) => s + r.participantCount, 0);
      const confirmedTeamsCount = confirmedRegs.filter(r => r.registrationType === 'team').length;
      return {
        data: rows,
        pagination: {
          page: 1,
          limit: 50,
          total: rows.length,
          totalPages: 1,
          summary: {
            confirmedAttendeesCount,
            confirmedTeamsCount,
            maxAttendees: ev.registration?.maxAttendees ?? null,
            maxTeams: ev.registration?.maxTeams ?? null,
          },
        },
      };
    },

    submitPublicEventRegistration(eventSlug, body) {
      const ev = state.events.find(e => e.slug === eventSlug && e.publicationStatus === 'published');
      if (!ev) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Event not found.' });
      const reg = ev.registration ?? {};
      if (reg.mode !== 'internal' || !reg.enabled) {
        throw new AdminApiError({ status: 409, code: 'REGISTRATION_UNAVAILABLE', message: 'Internal registration is not active.' });
      }
      const participants = body.participants ?? [];
      const emails = participants.map(p => String(p.email).trim().toLowerCase());
      if (new Set(emails).size !== emails.length) {
        throw new AdminApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Duplicate participant email within team.' });
      }
      const dup = state.eventRegistrations.find(
        r => r.event === ev._id && ['pending', 'confirmed', 'waitlisted'].includes(r.status) && r.normalizedEmails.some(em => emails.includes(em)),
      );
      if (dup) throw new AdminApiError({ status: 409, code: 'DUPLICATE_REGISTRATION', message: 'Participant is already registered for this event.' });

      const count = participants.length;
      const confirmedAttendees = state.eventRegistrations.filter(r => r.event === ev._id && r.status === 'confirmed').reduce((s, r) => s + r.participantCount, 0);
      const maxAtt = reg.maxAttendees ?? null;
      let status = 'pending';
      let waitlistPosition = null;
      if ((reg.approvalMode || 'automatic') === 'automatic') {
        if (maxAtt == null || confirmedAttendees + count <= maxAtt) {
          status = 'confirmed';
        } else if (reg.waitlistEnabled) {
          status = 'waitlisted';
          waitlistPosition = state.eventRegistrations.filter(r => r.event === ev._id && r.status === 'waitlisted').length + 1;
        } else {
          throw new AdminApiError({ status: 409, code: 'CAPACITY_REACHED', message: 'Event capacity reached.' });
        }
      }
      const ref = `BBS-REG-${nextId().slice(-6).toUpperCase()}`;
      const created = {
        _id: nextId(),
        referenceNumber: ref,
        event: ev._id,
        registrationType: body.registrationType,
        teamName: body.registrationType === 'team' ? body.teamName : null,
        participants,
        participantCount: count,
        normalizedEmails: emails,
        status,
        waitlistPosition,
        statusHistory: [{ fromStatus: null, toStatus: status, changedAt: new Date().toISOString() }],
        submittedAt: new Date().toISOString(),
      };
      state.eventRegistrations.unshift(created);
      return { referenceNumber: ref, eventTitle: ev.title, registrationType: body.registrationType, teamName: created.teamName, participantCount: count, status, waitlistPosition };
    },

    transitionStatus(regId, body, permissions = [], actorId = 'mock-admin-1', actorEmail = 'admin@dev') {
      const reg = state.eventRegistrations.find(r => r._id === regId);
      if (!reg) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Registration not found.' });
      assertOrganizerScope(reg.event, permissions, 'event-registrations:decide', actorId, 'decide');

      const allowed = { pending: ['confirmed', 'waitlisted', 'rejected', 'cancelled'], waitlisted: ['confirmed', 'rejected', 'cancelled'], confirmed: ['cancelled'], rejected: [], cancelled: [] };
      if (!allowed[reg.status]?.includes(body.status)) {
        throw new AdminApiError({ status: 409, code: 'INVALID_STATUS_TRANSITION', message: `Cannot transition from ${reg.status} to ${body.status}.` });
      }

      const ev = state.events.find(e => e._id === reg.event);
      if (body.status === 'confirmed') {
        const confirmedAttendees = state.eventRegistrations.filter(r => r.event === reg.event && r.status === 'confirmed').reduce((s, r) => s + r.participantCount, 0);
        if (ev?.registration?.maxAttendees != null && confirmedAttendees + reg.participantCount > ev.registration.maxAttendees) {
          throw new AdminApiError({ status: 409, code: 'CAPACITY_REACHED', message: 'Cannot confirm: capacity reached.' });
        }
        reg.waitlistPosition = null;
      }
      reg.statusHistory.push({ fromStatus: reg.status, toStatus: body.status, changedAt: new Date().toISOString(), reason: body.reason || null });
      reg.status = body.status;
      addAudit(actorEmail, `event-registration.${body.status}`, 'eventRegistration', regId, { slug: reg.referenceNumber });
      return reg;
    },

    modifyTeam(regId, body, permissions = [], actorId = 'mock-admin-1', actorEmail = 'admin@dev') {
      const reg = state.eventRegistrations.find(r => r._id === regId);
      if (!reg) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Registration not found.' });
      assertOrganizerScope(reg.event, permissions, 'event-registrations:manage', actorId, 'manage');
      if (body.teamName !== undefined) reg.teamName = body.teamName;
      if (body.participants) {
        reg.participants = body.participants;
        reg.participantCount = body.participants.length;
        reg.normalizedEmails = body.participants.map(p => String(p.email).trim().toLowerCase());
      }
      addAudit(actorEmail, 'event-registration.team.update', 'eventRegistration', regId, { slug: reg.referenceNumber });
      return reg;
    },

    listOrganizers(eventId, permissions) {
      if (!can(permissions, 'events:read')) throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing events:read permission.' });
      return state.eventOrganizers.filter(o => o.event === eventId);
    },

    assignOrganizer(eventId, body, permissions, actorEmail) {
      if (!can(permissions, 'events:assign-organizers')) throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing events:assign-organizers permission.' });
      const user = state.users.find(u => u._id === body.administrator) || { _id: body.administrator, fullName: 'Organizer', email: 'org@example.edu', role: 'EDITOR' };
      const created = { _id: nextId(), event: eventId, administrator: user, roleLabel: body.roleLabel || 'Organizer', capabilities: body.capabilities, isActive: true };
      state.eventOrganizers.push(created);
      addAudit(actorEmail, 'event.organizer.assign', 'content', eventId, {});
      return created;
    },

    removeOrganizer(assignmentId, permissions) {
      if (!can(permissions, 'events:assign-organizers')) throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing events:assign-organizers permission.' });
      state.eventOrganizers = state.eventOrganizers.filter(o => o._id !== assignmentId);
      return { removed: true };
    },

    exportCsv(eventId, permissions) {
      if (!can(permissions, 'event-registrations:export')) throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing export permission.' });
      const rows = state.eventRegistrations.filter(r => r.event === eventId);
      const headers = ['Reference', 'Format', 'Team', 'Status', 'Name', 'Email'].map(sanitizeCsvCell).join(',');
      const lines = [];
      for (const r of rows) {
        for (const p of r.participants) {
          lines.push([r.referenceNumber, r.registrationType, r.teamName || '', r.status, p.fullName, p.email].map(sanitizeCsvCell).join(','));
        }
      }
      return [headers, ...lines].join('\r\n');
    },
  };
}
