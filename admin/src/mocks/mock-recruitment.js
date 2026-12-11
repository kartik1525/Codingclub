import { AdminApiError } from '../api/api-errors.js';
import { can } from '../lib/permissions.js';

function roid(n) {
  return `675910000000000000${String(n).padStart(6, '0')}`;
}

export function makeInitialRecruitmentState(oid) {
  const now = new Date();
  const futureClose = new Date(now.getTime() + 14 * 86400_000).toISOString();
  const pastOpen = new Date(now.getTime() - 5 * 86400_000).toISOString();
  const pastClose = new Date(now.getTime() - 2 * 86400_000).toISOString();

  return {
    drives: [
      {
        _id: roid(1),
        title: 'Sample Core Team Recruitment 2026',
        slug: 'sample-core-team-2026',
        description: 'Fictional development drive for core technical and organizational leads.',
        recruitmentType: 'CORE_TEAM',
        academicSession: oid ? oid(50) : null,
        event: null,
        opensAt: pastOpen,
        closesAt: futureClose,
        effectiveStatus: 'open',
        isAcceptingApplications: true,
        eligibility: 'Open to all enrolled students (fictional mock criteria).',
        positions: [
          { key: 'web-dev', title: 'Web Development', description: 'Build club web platforms.', department: 'Technical', capacity: 3 },
          { key: 'event-mgmt', title: 'Event Management', description: 'Coordinate workshops and hackathons.', department: 'Operations', capacity: 2 },
        ],
        technicalAreas: ['web-systems', 'ai-ml'],
        intakeCapacity: 5,
        instructions: 'Provide accurate academic details and motivation (dev mock).',
        formVersion: 1,
        formFields: [
          { key: 'project-highlight', label: 'Notable project or contribution', type: 'long_text', helpText: 'Describe something you built or organized.', required: true, options: [], displayOrder: 0 },
          { key: 'weekly-hours', label: 'Weekly availability (hours)', type: 'number', required: true, minValue: 1, maxValue: 30, options: [], displayOrder: 1 },
        ],
        evaluationCriteriaVersion: 1,
        evaluationCriteria: [
          { key: 'technical-skills', name: 'Technical Skills', description: 'Depth in chosen track', maxScore: 10, weight: 1.5 },
          { key: 'communication', name: 'Communication', description: 'Clarity and teamwork', maxScore: 10, weight: 1 },
        ],
        publicationStatus: 'published',
        recruitmentStatus: 'open',
        __v: 0,
        createdAt: pastOpen,
        updatedAt: pastOpen,
      },
      {
        _id: roid(2),
        title: 'Sample Permanent Volunteer Pool 2026',
        slug: 'sample-permanent-volunteers-2026',
        description: 'Fictional ongoing volunteer intake for campus workshops and events.',
        recruitmentType: 'PERMANENT_VOLUNTEER',
        academicSession: oid ? oid(50) : null,
        event: null,
        opensAt: pastOpen,
        closesAt: futureClose,
        effectiveStatus: 'open',
        isAcceptingApplications: true,
        eligibility: 'Enrolled students willing to assist with club activities.',
        positions: [
          { key: 'registration-desk', title: 'Registration Desk', description: 'Check-in and participant support', department: 'Operations', capacity: null },
          { key: 'tech-support', title: 'Technical Support', description: 'Lab setup and troubleshooting', department: 'Technical', capacity: null },
        ],
        technicalAreas: [],
        intakeCapacity: null,
        instructions: 'Select your preferred event support responsibilities.',
        formVersion: 1,
        formFields: [
          { key: 'prior-volunteering', label: 'Prior volunteering experience', type: 'short_text', required: false, options: [], displayOrder: 0 },
        ],
        evaluationCriteriaVersion: 1,
        evaluationCriteria: [
          { key: 'commitment', name: 'Commitment & Reliability', description: 'Availability across semesters', maxScore: 10, weight: 1 },
        ],
        publicationStatus: 'published',
        recruitmentStatus: 'open',
        __v: 0,
        createdAt: pastOpen,
        updatedAt: pastOpen,
      },
      {
        _id: roid(3),
        title: 'Sample Hackathon Volunteer Drive',
        slug: 'sample-hackathon-volunteers',
        description: 'Fictional event-specific volunteers for Sample Hackathon.',
        recruitmentType: 'EVENT_VOLUNTEER',
        academicSession: oid ? oid(50) : null,
        event: { _id: oid ? oid(10) : roid(99), slug: 'sample-hackathon-web', title: 'Sample Hackathon (Dedicated Website)' },
        opensAt: pastOpen,
        closesAt: futureClose,
        effectiveStatus: 'open',
        isAcceptingApplications: true,
        eligibility: 'Available during the hackathon weekend.',
        positions: [
          { key: 'venue-mgmt', title: 'Venue Management', description: 'Coordinate room logistics', department: 'Logistics', capacity: 4 },
        ],
        technicalAreas: [],
        intakeCapacity: 6,
        instructions: 'Event-specific volunteer assignment only.',
        formVersion: 1,
        formFields: [],
        evaluationCriteriaVersion: 1,
        evaluationCriteria: [
          { key: 'availability', name: 'Event Availability', description: 'Full-day availability', maxScore: 10, weight: 1 },
        ],
        publicationStatus: 'published',
        recruitmentStatus: 'open',
        __v: 0,
        createdAt: pastOpen,
        updatedAt: pastOpen,
      },
      {
        _id: roid(4),
        title: 'Sample Closed Drive (2025)',
        slug: 'sample-closed-drive-2025',
        description: 'Fictional closed recruitment drive retained for historical review.',
        recruitmentType: 'CORE_TEAM',
        academicSession: oid ? oid(50) : null,
        event: null,
        opensAt: pastOpen,
        closesAt: pastClose,
        effectiveStatus: 'closed',
        isAcceptingApplications: false,
        eligibility: 'Closed.',
        positions: [],
        technicalAreas: [],
        intakeCapacity: 2,
        instructions: '',
        formVersion: 1,
        formFields: [],
        evaluationCriteriaVersion: 1,
        evaluationCriteria: [],
        publicationStatus: 'published',
        recruitmentStatus: 'closed',
        closedAt: pastClose,
        __v: 0,
        createdAt: pastOpen,
        updatedAt: pastClose,
      },
    ],
    reviewers: [
      {
        _id: roid(101),
        drive: roid(1),
        administrator: { _id: 'mock-admin-1', fullName: 'Sample Super Admin', email: 'superadmin@example.edu', role: 'SUPER_ADMIN' },
        roleLabel: 'Lead Reviewer',
        capabilities: ['view', 'review', 'evaluate', 'shortlist', 'interview', 'decide', 'export'],
        isActive: true,
      },
    ],
    applications: [
      {
        _id: roid(201),
        referenceNumber: 'BBS-REC-SAMPLE01',
        drive: { _id: roid(1), title: 'Sample Core Team Recruitment 2026', slug: 'sample-core-team-2026', recruitmentType: 'CORE_TEAM', intakeCapacity: 5, evaluationCriteria: [
          { key: 'technical-skills', name: 'Technical Skills', maxScore: 10, weight: 1.5 },
          { key: 'communication', name: 'Communication', maxScore: 10, weight: 1 },
        ] },
        recruitmentType: 'CORE_TEAM',
        applicant: {
          fullName: 'Aarav Sample (Mock)',
          email: 'aarav.sample@example.edu',
          normalizedEmail: 'aarav.sample@example.edu',
          institution: 'BBS College of Engineering',
          course: 'B.Tech',
          branch: 'CSE',
          academicYear: '2nd Year',
          githubUrl: 'https://github.com/example',
        },
        preferredPositions: ['Web Development'],
        technicalInterests: ['web-systems'],
        skills: ['React', 'Node.js'],
        motivation: 'Fictional sample applicant motivation.',
        formVersion: 1,
        formSnapshot: [
          { key: 'project-highlight', label: 'Notable project or contribution', type: 'long_text' },
          { key: 'weekly-hours', label: 'Weekly availability (hours)', type: 'number' },
        ],
        customAnswers: { 'project-highlight': 'Built a campus timetable viewer.', 'weekly-hours': 6 },
        consentAcknowledged: true,
        status: 'shortlisted',
        statusHistory: [
          { fromStatus: null, toStatus: 'submitted', changedAt: pastOpen, applicantMessage: 'Application received.' },
          { fromStatus: 'submitted', toStatus: 'shortlisted', changedAt: now.toISOString(), internalNote: 'Strong technical profile.' },
        ],
        aggregateScore: { averageScore: 22, maxPossibleScore: 25, evaluationCount: 1 },
        submittedAt: pastOpen,
      },
      {
        _id: roid(202),
        referenceNumber: 'BBS-REC-SAMPLE02',
        drive: { _id: roid(2), title: 'Sample Permanent Volunteer Pool 2026', slug: 'sample-permanent-volunteers-2026', recruitmentType: 'PERMANENT_VOLUNTEER', intakeCapacity: null, evaluationCriteria: [
          { key: 'commitment', name: 'Commitment & Reliability', maxScore: 10, weight: 1 },
        ] },
        recruitmentType: 'PERMANENT_VOLUNTEER',
        applicant: {
          fullName: 'Diya Sample (Mock)',
          email: 'diya.sample@example.edu',
          normalizedEmail: 'diya.sample@example.edu',
          institution: 'BBS College of Engineering',
          course: 'B.Tech',
          branch: 'IT',
          academicYear: '1st Year',
        },
        preferredPositions: ['Registration Desk'],
        technicalInterests: [],
        skills: ['Coordination', 'Communication'],
        motivation: 'Eager to assist with workshops.',
        formVersion: 1,
        formSnapshot: [],
        customAnswers: {},
        consentAcknowledged: true,
        status: 'submitted',
        statusHistory: [{ fromStatus: null, toStatus: 'submitted', changedAt: pastOpen }],
        aggregateScore: { averageScore: 0, maxPossibleScore: 0, evaluationCount: 0 },
        submittedAt: pastOpen,
      },
    ],
    reviews: [
      {
        _id: roid(301),
        application: roid(201),
        drive: roid(1),
        reviewer: { _id: 'mock-admin-1', fullName: 'Sample Super Admin', email: 'superadmin@example.edu', role: 'SUPER_ADMIN' },
        scores: [
          { criterionKey: 'technical-skills', criterionName: 'Technical Skills', score: 9, maxScore: 10, weight: 1.5, comment: 'Good React fundamentals' },
          { criterionKey: 'communication', criterionName: 'Communication', score: 8.5, maxScore: 10, weight: 1, comment: 'Clear answers' },
        ],
        totalWeightedScore: 22,
        maxPossibleScore: 25,
        overallComment: 'Recommended for core team interview.',
        recommendation: 'strong_yes',
        submittedAt: pastOpen,
      },
    ],
    volunteers: [
      {
        _id: roid(401),
        volunteerCode: 'BBS-VOL-SAMPLE01',
        fullName: 'Rohan Volunteer (Mock)',
        email: 'rohan.vol@example.edu',
        normalizedEmail: 'rohan.vol@example.edu',
        institution: 'BBS College of Engineering',
        course: 'B.Tech',
        branch: 'CSE',
        academicYear: '3rd Year',
        skills: ['Photography', 'Logistics'],
        preferredResponsibilities: ['Registration Desk', 'Venue Management'],
        technicalInterests: ['web-systems'],
        availability: 'Weekends & lab afternoons',
        status: 'active',
        joinedAt: pastOpen,
        __v: 0,
      },
    ],
    eventVolunteers: [
      {
        _id: roid(501),
        event: { _id: oid ? oid(10) : roid(99), slug: 'sample-hackathon-web', title: 'Sample Hackathon (Dedicated Website)' },
        volunteerProfile: { _id: roid(401), volunteerCode: 'BBS-VOL-SAMPLE01', status: 'active' },
        participantEmail: 'rohan.vol@example.edu',
        participantName: 'Rohan Volunteer (Mock)',
        assignmentSource: 'permanent_pool',
        responsibility: 'Registration Desk',
        status: 'confirmed',
        assignedAt: pastOpen,
        notes: 'Fictional dev assignment',
        __v: 0,
      },
    ],
    teamMembersCreated: [],
  };
}

function assertPerm(permissions, perm) {
  if (!can(permissions, perm)) {
    throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: `Missing permission: ${perm}` });
  }
}

export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '""';
  let str = Array.isArray(value) ? value.join('; ') : String(value);
  str = str.replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
}

export function createMockRecruitmentHandler(state, nextId, addAudit) {
  function checkDriveScope(driveId, permissions, globalPerm, actorId, capability) {
    if (can(permissions, globalPerm)) return;
    const assigned = state.reviewers.find(
      r => r.drive === driveId && (r.administrator?._id === actorId || r.administrator === actorId) && r.isActive,
    );
    if (!assigned || (!assigned.capabilities.includes(capability) && !assigned.capabilities.includes('manage'))) {
      throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'You do not have reviewer access to this drive.' });
    }
  }

  return {
    getSummary(permissions) {
      assertPerm(permissions, 'recruitment:read');
      const openDrives = state.drives.filter(d => d.publicationStatus === 'published' && d.recruitmentStatus === 'open');
      return {
        isFictionalMock: true,
        activeDrives: openDrives.length,
        totalDrives: state.drives.length,
        applicationsByType: {
          CORE_TEAM: state.applications.filter(a => a.recruitmentType === 'CORE_TEAM').length,
          PERMANENT_VOLUNTEER: state.applications.filter(a => a.recruitmentType === 'PERMANENT_VOLUNTEER').length,
          EVENT_VOLUNTEER: state.applications.filter(a => a.recruitmentType === 'EVENT_VOLUNTEER').length,
        },
        applicationsByStatus: {
          submitted: state.applications.filter(a => a.status === 'submitted').length,
          under_review: state.applications.filter(a => a.status === 'under_review').length,
          shortlisted: state.applications.filter(a => a.status === 'shortlisted').length,
          interview_scheduled: state.applications.filter(a => a.status === 'interview_scheduled').length,
          waitlisted: state.applications.filter(a => a.status === 'waitlisted').length,
          approved: state.applications.filter(a => a.status === 'approved').length,
          rejected: state.applications.filter(a => a.status === 'rejected').length,
        },
        awaitingReview: state.applications.filter(a => a.status === 'submitted' || a.status === 'under_review').length,
        activeVolunteers: state.volunteers.filter(v => v.status === 'active').length,
        activeEventAssignments: state.eventVolunteers.filter(ev => ev.status === 'assigned' || ev.status === 'confirmed').length,
        upcomingDeadlines: openDrives.slice(0, 5),
      };
    },

    list(resource, params = {}, permissions = [], actorId = 'mock-admin-1') {
      if (resource === 'recruitment-drives') {
        assertPerm(permissions, 'recruitment:read');
        let rows = [...state.drives];
        if (params.recruitmentType) rows = rows.filter(d => d.recruitmentType === params.recruitmentType);
        if (params.publicationStatus) rows = rows.filter(d => d.publicationStatus === params.publicationStatus);
        if (params.search) {
          const q = String(params.search).toLowerCase();
          rows = rows.filter(d => d.title.toLowerCase().includes(q) || d.slug.toLowerCase().includes(q));
        }
        return { data: rows, pagination: { page: 1, limit: 50, total: rows.length, totalPages: 1 } };
      }

      if (resource === 'recruitment-applications') {
        const hasGlobal = can(permissions, 'applications:read');
        const assignedDriveIds = state.reviewers
          .filter(r => (r.administrator?._id === actorId || r.administrator === actorId) && r.isActive)
          .map(r => r.drive);
        if (!hasGlobal && assignedDriveIds.length === 0) {
          throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: 'Missing applications:read permission.' });
        }
        let rows = hasGlobal ? [...state.applications] : state.applications.filter(a => assignedDriveIds.includes(a.drive?._id || a.drive));
        if (params.drive) rows = rows.filter(a => (a.drive?._id || a.drive) === params.drive);
        if (params.recruitmentType) rows = rows.filter(a => a.recruitmentType === params.recruitmentType);
        if (params.status) rows = rows.filter(a => a.status === params.status);
        if (params.search) {
          const q = String(params.search).toLowerCase();
          rows = rows.filter(a => a.referenceNumber.toLowerCase().includes(q) || a.applicant.fullName.toLowerCase().includes(q) || a.applicant.email.toLowerCase().includes(q));
        }
        return { data: rows, pagination: { page: 1, limit: 50, total: rows.length, totalPages: 1 } };
      }

      if (resource === 'volunteers') {
        assertPerm(permissions, 'volunteers:read');
        let rows = [...state.volunteers];
        if (params.status) rows = rows.filter(v => v.status === params.status);
        if (params.search) {
          const q = String(params.search).toLowerCase();
          rows = rows.filter(v => v.fullName.toLowerCase().includes(q) || v.email.toLowerCase().includes(q) || v.volunteerCode.toLowerCase().includes(q));
        }
        return { data: rows, pagination: { page: 1, limit: 50, total: rows.length, totalPages: 1 } };
      }

      if (resource === 'event-volunteers') {
        assertPerm(permissions, 'event-volunteers:read');
        let rows = [...state.eventVolunteers];
        if (params.event) rows = rows.filter(ev => (ev.event?._id || ev.event) === params.event);
        if (params.status) rows = rows.filter(ev => ev.status === params.status);
        if (params.assignmentSource) rows = rows.filter(ev => ev.assignmentSource === params.assignmentSource);
        if (params.search) {
          const q = String(params.search).toLowerCase();
          rows = rows.filter(ev => ev.participantName.toLowerCase().includes(q) || ev.responsibility.toLowerCase().includes(q));
        }
        return { data: rows, pagination: { page: 1, limit: 50, total: rows.length, totalPages: 1 } };
      }
      return null;
    },

    get(resource, id, permissions = [], actorId = 'mock-admin-1') {
      if (resource === 'recruitment-drives') {
        assertPerm(permissions, 'recruitment:read');
        const doc = state.drives.find(d => d._id === id);
        if (!doc) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Recruitment drive not found.' });
        return doc;
      }
      if (resource === 'recruitment-applications') {
        const app = state.applications.find(a => a._id === id);
        if (!app) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Application not found.' });
        const driveId = app.drive?._id || app.drive;
        checkDriveScope(driveId, permissions, 'applications:read', actorId, 'view');
        const reviews = state.reviews.filter(r => r.application === id);
        return { application: app, reviews };
      }
      if (resource === 'volunteers') {
        assertPerm(permissions, 'volunteers:read');
        const profile = state.volunteers.find(v => v._id === id);
        if (!profile) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Volunteer not found.' });
        const assignments = state.eventVolunteers.filter(ev => (ev.volunteerProfile?._id || ev.volunteerProfile) === id);
        return { profile, assignments };
      }
      return null;
    },

    create(resource, body, permissions, actorEmail) {
      if (resource === 'recruitment-drives') {
        assertPerm(permissions, 'recruitment:manage');
        if (body.recruitmentType === 'EVENT_VOLUNTEER' && !body.event) {
          throw new AdminApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'An associated event is required for EVENT_VOLUNTEER recruitment.' });
        }
        const now = new Date().toISOString();
        const evObj = body.event ? state.events.find(e => e._id === body.event) || { _id: body.event, title: 'Event' } : null;
        const doc = {
          _id: nextId(),
          ...body,
          event: evObj ? { _id: evObj._id, slug: evObj.slug, title: evObj.title } : null,
          formVersion: 1,
          evaluationCriteriaVersion: 1,
          publicationStatus: 'draft',
          recruitmentStatus: 'draft',
          effectiveStatus: 'draft',
          isAcceptingApplications: false,
          __v: 0,
          createdAt: now,
          updatedAt: now,
        };
        state.drives.unshift(doc);
        addAudit(actorEmail, 'recruitment.create', 'recruitmentDrive', doc._id, { slug: doc.slug });
        return doc;
      }
      if (resource === 'event-volunteers') {
        assertPerm(permissions, 'event-volunteers:manage');
        let email = body.participantEmail?.toLowerCase();
        let name = body.participantName;
        let volRef = null;
        if (body.volunteerProfile) {
          const vol = state.volunteers.find(v => v._id === body.volunteerProfile);
          if (!vol) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Volunteer not found.' });
          email = vol.normalizedEmail;
          name = vol.fullName;
          volRef = { _id: vol._id, volunteerCode: vol.volunteerCode, status: vol.status };
        }
        const dup = state.eventVolunteers.find(
          ev => (ev.event?._id || ev.event) === body.event && ev.participantEmail === email && ev.responsibility === body.responsibility && ev.status !== 'cancelled',
        );
        if (dup) throw new AdminApiError({ status: 409, code: 'DUPLICATE_ASSIGNMENT', message: 'Volunteer already assigned to this responsibility for this event.' });
        const evObj = state.events.find(e => e._id === body.event) || { _id: body.event, title: 'Event' };
        const created = {
          _id: nextId(),
          event: { _id: evObj._id, slug: evObj.slug, title: evObj.title },
          volunteerProfile: volRef,
          participantEmail: email,
          participantName: name,
          assignmentSource: volRef ? 'permanent_pool' : (body.assignmentSource || 'manual'),
          responsibility: body.responsibility,
          status: 'assigned',
          assignedAt: new Date().toISOString(),
          notes: body.notes || null,
          __v: 0,
        };
        state.eventVolunteers.unshift(created);
        addAudit(actorEmail, 'event-volunteer.assign', 'eventVolunteerAssignment', created._id, {});
        return created;
      }
      return null;
    },

    update(resource, id, body, permissions, actorEmail) {
      if (resource === 'recruitment-drives') {
        assertPerm(permissions, 'recruitment:manage');
        const doc = state.drives.find(d => d._id === id);
        if (!doc) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Recruitment drive not found.' });
        if (body.version !== undefined && body.version !== doc.__v) throw new AdminApiError({ status: 409, code: 'CONFLICT', message: 'Version conflict.' });
        if (body.formFields) doc.formVersion = (doc.formVersion ?? 1) + 1;
        if (body.evaluationCriteria) doc.evaluationCriteriaVersion = (doc.evaluationCriteriaVersion ?? 1) + 1;
        Object.assign(doc, body);
        delete doc.version;
        doc.__v += 1;
        doc.updatedAt = new Date().toISOString();
        addAudit(actorEmail, 'recruitment.update', 'recruitmentDrive', doc._id, { slug: doc.slug });
        return doc;
      }
      if (resource === 'volunteers') {
        assertPerm(permissions, 'volunteers:manage');
        const doc = state.volunteers.find(v => v._id === id);
        if (!doc) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Volunteer not found.' });
        Object.assign(doc, body);
        doc.__v = (doc.__v ?? 0) + 1;
        addAudit(actorEmail, 'volunteer.update', 'volunteerProfile', doc._id, { slug: doc.volunteerCode });
        return doc;
      }
      if (resource === 'event-volunteers') {
        assertPerm(permissions, 'event-volunteers:manage');
        const doc = state.eventVolunteers.find(ev => ev._id === id);
        if (!doc) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Assignment not found.' });
        Object.assign(doc, body);
        doc.__v = (doc.__v ?? 0) + 1;
        return doc;
      }
      return null;
    },

    driveAction(id, act, body = {}, permissions = [], actorEmail = 'admin@dev') {
      const doc = state.drives.find(d => d._id === id);
      if (!doc) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Recruitment drive not found.' });
      if (act === 'publish') {
        assertPerm(permissions, 'recruitment:publish');
        doc.publicationStatus = 'published';
        doc.recruitmentStatus = 'open';
        doc.effectiveStatus = 'open';
        doc.isAcceptingApplications = true;
        doc.__v += 1;
        addAudit(actorEmail, 'recruitment.publish', 'recruitmentDrive', doc._id, { slug: doc.slug });
        return doc;
      }
      if (act === 'close') {
        assertPerm(permissions, 'recruitment:manage');
        doc.recruitmentStatus = 'closed';
        doc.effectiveStatus = 'closed';
        doc.isAcceptingApplications = false;
        doc.closedAt = new Date().toISOString();
        addAudit(actorEmail, 'recruitment.close', 'recruitmentDrive', doc._id, { slug: doc.slug });
        return doc;
      }
      if (act === 'archive') {
        assertPerm(permissions, 'recruitment:manage');
        doc.publicationStatus = 'archived';
        doc.recruitmentStatus = 'archived';
        doc.effectiveStatus = 'archived';
        doc.isAcceptingApplications = false;
        return doc;
      }
      if (act === 'reviewers') {
        assertPerm(permissions, 'recruitment:read');
        return state.reviewers.filter(r => r.drive === id);
      }
      if (act === 'assign-reviewer') {
        assertPerm(permissions, 'recruitment:assign-reviewers');
        const user = state.users.find(u => u._id === body.administrator) || { _id: body.administrator, fullName: 'Reviewer', email: 'rev@example.edu', role: 'EDITOR' };
        const existing = state.reviewers.find(r => r.drive === id && (r.administrator?._id || r.administrator) === body.administrator);
        if (existing) {
          existing.capabilities = body.capabilities;
          existing.roleLabel = body.roleLabel || existing.roleLabel;
          existing.isActive = body.isActive ?? true;
          return existing;
        }
        const created = { _id: nextId(), drive: id, administrator: user, roleLabel: body.roleLabel || 'Reviewer', capabilities: body.capabilities, isActive: true };
        state.reviewers.push(created);
        addAudit(actorEmail, 'recruitment.reviewer.assign', 'recruitmentDrive', id, { slug: doc.slug });
        return created;
      }
      if (act === 'remove-reviewer') {
        assertPerm(permissions, 'recruitment:assign-reviewers');
        state.reviewers = state.reviewers.filter(r => r._id !== body.assignmentId);
        return { removed: true };
      }
      throw new AdminApiError({ status: 400, code: 'BAD_REQUEST', message: `Unsupported drive action: ${act}` });
    },

    submitPublicApplication(driveSlug, body) {
      const drive = state.drives.find(d => d.slug === driveSlug && d.publicationStatus === 'published');
      if (!drive) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Recruitment drive not found.' });
      if (!drive.isAcceptingApplications) throw new AdminApiError({ status: 409, code: 'RECRUITMENT_CLOSED', message: 'This recruitment drive is closed.' });
      const normalizedEmail = String(body.email || '').trim().toLowerCase();
      if (state.applications.some(a => (a.drive?._id || a.drive) === drive._id && a.applicant.normalizedEmail === normalizedEmail)) {
        throw new AdminApiError({ status: 409, code: 'DUPLICATE_APPLICATION', message: 'An application for this recruitment drive has already been received.' });
      }
      if (!body.consentAcknowledged) {
        throw new AdminApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Privacy consent acknowledgment is required.' });
      }
      const ref = `BBS-REC-${nextId().slice(-6).toUpperCase()}`;
      const app = {
        _id: nextId(),
        referenceNumber: ref,
        drive: { _id: drive._id, title: drive.title, slug: drive.slug, recruitmentType: drive.recruitmentType, intakeCapacity: drive.intakeCapacity, evaluationCriteria: drive.evaluationCriteria },
        recruitmentType: drive.recruitmentType,
        applicant: { ...body, email: normalizedEmail, normalizedEmail },
        preferredPositions: body.preferredPositions ?? [],
        technicalInterests: body.technicalInterests ?? [],
        skills: body.skills ?? [],
        motivation: body.motivation ?? null,
        formVersion: drive.formVersion ?? 1,
        formSnapshot: drive.formFields ?? [],
        customAnswers: body.customAnswers ?? {},
        consentAcknowledged: true,
        status: 'submitted',
        statusHistory: [{ fromStatus: null, toStatus: 'submitted', changedAt: new Date().toISOString() }],
        aggregateScore: { averageScore: 0, maxPossibleScore: 0, evaluationCount: 0 },
        submittedAt: new Date().toISOString(),
      };
      state.applications.unshift(app);
      return { referenceNumber: ref, driveTitle: drive.title, recruitmentType: drive.recruitmentType, status: 'submitted', submittedAt: app.submittedAt };
    },

    applicationAction(id, act, body = {}, permissions = [], actorId = 'mock-admin-1', actorEmail = 'admin@dev') {
      const app = state.applications.find(a => a._id === id);
      if (!app) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Application not found.' });
      const driveId = app.drive?._id || app.drive;
      const drive = state.drives.find(d => d._id === driveId);

      if (act === 'evaluate') {
        checkDriveScope(driveId, permissions, 'applications:review', actorId, 'evaluate');
        const criteria = drive?.evaluationCriteria ?? [];
        let total = 0;
        let max = 0;
        const scores = (body.scores ?? []).map(s => {
          const c = criteria.find(cr => cr.key === s.criterionKey) || { name: s.criterionKey, maxScore: 10, weight: 1 };
          total += Number(s.score) * Number(c.weight ?? 1);
          max += Number(c.maxScore) * Number(c.weight ?? 1);
          return { criterionKey: s.criterionKey, criterionName: c.name, score: Number(s.score), maxScore: c.maxScore, weight: c.weight ?? 1, comment: s.comment || null };
        });
        let rev = state.reviews.find(r => r.application === id && (r.reviewer?._id || r.reviewer) === actorId);
        if (!rev) {
          rev = { _id: nextId(), application: id, drive: driveId, reviewer: { _id: actorId, fullName: actorEmail, email: actorEmail, role: 'ADMIN' } };
          state.reviews.unshift(rev);
        }
        Object.assign(rev, { scores, totalWeightedScore: total, maxPossibleScore: max, overallComment: body.overallComment || null, recommendation: body.recommendation || 'neutral', submittedAt: new Date().toISOString() });
        const allRevs = state.reviews.filter(r => r.application === id);
        app.aggregateScore = {
          averageScore: Number((allRevs.reduce((s, r) => s + r.totalWeightedScore, 0) / allRevs.length).toFixed(2)),
          maxPossibleScore: Number((allRevs.reduce((s, r) => s + r.maxPossibleScore, 0) / allRevs.length).toFixed(2)),
          evaluationCount: allRevs.length,
        };
        addAudit(actorEmail, 'application.evaluate', 'recruitmentApplication', id, { slug: app.referenceNumber });
        return { review: rev, aggregateScore: app.aggregateScore };
      }

      if (act === 'interview') {
        checkDriveScope(driveId, permissions, 'applications:interview', actorId, 'interview');
        app.interview = body;
        if (app.status !== 'interview_scheduled' && body.status === 'scheduled') {
          app.statusHistory.push({ fromStatus: app.status, toStatus: 'interview_scheduled', changedAt: new Date().toISOString(), internalNote: `Interview (${body.mode})` });
          app.status = 'interview_scheduled';
        }
        addAudit(actorEmail, 'application.interview', 'recruitmentApplication', id, { slug: app.referenceNumber });
        return app;
      }

      if (act === 'status') {
        const capMap = { under_review: 'review', shortlisted: 'shortlist', waitlisted: 'shortlist', rejected: 'decide', withdrawn: 'decide' };
        const permMap = { under_review: 'applications:review', shortlisted: 'applications:shortlist', waitlisted: 'applications:shortlist', rejected: 'applications:decide', withdrawn: 'applications:decide' };
        checkDriveScope(driveId, permissions, permMap[body.status] || 'applications:review', actorId, capMap[body.status] || 'review');
        if (['approved', 'rejected', 'withdrawn'].includes(app.status)) {
          throw new AdminApiError({ status: 409, code: 'INVALID_STATUS_TRANSITION', message: `Cannot transition from ${app.status}.` });
        }
        app.statusHistory.push({ fromStatus: app.status, toStatus: body.status, changedAt: new Date().toISOString(), internalNote: body.internalNote || null });
        app.status = body.status;
        addAudit(actorEmail, `application.${body.status === 'rejected' ? 'reject' : 'review'}`, 'recruitmentApplication', id, { slug: app.referenceNumber });
        return app;
      }

      if (act === 'approve') {
        checkDriveScope(driveId, permissions, 'applications:decide', actorId, 'decide');
        if (app.status === 'approved') throw new AdminApiError({ status: 409, code: 'ALREADY_APPROVED', message: 'Application already approved.' });
        if (drive?.intakeCapacity != null) {
          const approvedCount = state.applications.filter(a => (a.drive?._id || a.drive) === driveId && a.status === 'approved').length;
          if (approvedCount >= drive.intakeCapacity) {
            throw new AdminApiError({ status: 409, code: 'CAPACITY_REACHED', message: `Capacity (${drive.intakeCapacity}) reached.` });
          }
        }

        if (app.recruitmentType === 'PERMANENT_VOLUNTEER') {
          let vol = state.volunteers.find(v => v.normalizedEmail === app.applicant.normalizedEmail);
          if (!vol) {
            vol = {
              _id: nextId(),
              volunteerCode: `BBS-VOL-${nextId().slice(-6).toUpperCase()}`,
              fullName: app.applicant.fullName,
              email: app.applicant.email,
              normalizedEmail: app.applicant.normalizedEmail,
              skills: app.skills ?? [],
              preferredResponsibilities: app.preferredPositions ?? [],
              status: 'active',
              joinedAt: new Date().toISOString(),
              __v: 0,
            };
            state.volunteers.unshift(vol);
          }
          app.resultingVolunteerProfileId = vol._id;
        } else if (app.recruitmentType === 'EVENT_VOLUNTEER') {
          const evId = drive?.event?._id || drive?.event;
          const resp = body.responsibility || app.preferredPositions?.[0] || 'Event Volunteer';
          const dup = state.eventVolunteers.find(ev => (ev.event?._id || ev.event) === evId && ev.participantEmail === app.applicant.normalizedEmail && ev.responsibility === resp);
          if (dup) throw new AdminApiError({ status: 409, code: 'DUPLICATE_ASSIGNMENT', message: 'Volunteer already assigned.' });
          const created = {
            _id: nextId(),
            event: drive.event,
            volunteerProfile: null,
            participantEmail: app.applicant.normalizedEmail,
            participantName: app.applicant.fullName,
            assignmentSource: 'event_recruitment',
            responsibility: resp,
            status: 'assigned',
            assignedAt: new Date().toISOString(),
            __v: 0,
          };
          state.eventVolunteers.unshift(created);
          app.resultingEventAssignmentId = created._id;
        } else if (app.recruitmentType === 'CORE_TEAM') {
          const tm = {
            _id: nextId(),
            name: app.applicant.fullName,
            slug: `${app.applicant.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${nextId().slice(-4)}`,
            visibility: 'private',
            publicationStatus: 'draft',
          };
          state.teamMembersCreated.push(tm);
          app.resultingTeamMemberId = tm._id;
        }

        app.statusHistory.push({ fromStatus: app.status, toStatus: 'approved', changedAt: new Date().toISOString(), internalNote: body.internalNote || null });
        app.status = 'approved';
        app.decision = { outcome: 'approved', decidedAt: new Date().toISOString(), summary: body.summary || null };
        addAudit(actorEmail, 'application.approve', 'recruitmentApplication', id, { slug: app.referenceNumber });
        return app;
      }

      throw new AdminApiError({ status: 400, code: 'BAD_REQUEST', message: `Unsupported application action: ${act}` });
    },

    assignVolunteerToEvent(volunteerId, body, permissions, actorEmail) {
      assertPerm(permissions, 'volunteers:assign');
      const vol = state.volunteers.find(v => v._id === volunteerId);
      if (!vol) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Volunteer not found.' });
      if (vol.status !== 'active') throw new AdminApiError({ status: 409, code: 'VOLUNTEER_INACTIVE', message: 'Volunteer must be active.' });
      return this.create('event-volunteers', { ...body, volunteerProfile: volunteerId }, [...permissions, 'event-volunteers:manage'], actorEmail);
    },

    exportCsv(resource, permissions) {
      assertPerm(permissions, 'applications:export');
      if (resource === 'recruitment-applications') {
        const headers = ['Reference', 'Type', 'Status', 'Name', 'Email'];
        const lines = state.applications.map(a => [a.referenceNumber, a.recruitmentType, a.status, a.applicant.fullName, a.applicant.email].map(sanitizeCsvCell).join(','));
        return [headers.map(sanitizeCsvCell).join(','), ...lines].join('\r\n');
      }
      if (resource === 'volunteers') {
        const headers = ['Code', 'Name', 'Email', 'Status'];
        const lines = state.volunteers.map(v => [v.volunteerCode, v.fullName, v.email, v.status].map(sanitizeCsvCell).join(','));
        return [headers.map(sanitizeCsvCell).join(','), ...lines].join('\r\n');
      }
      return '';
    },
  };
}
