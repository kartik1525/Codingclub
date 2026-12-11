import { AdminApiError } from '../api/api-errors.js';
import { can } from '../lib/permissions.js';
import { createMockRecruitmentHandler, makeInitialRecruitmentState } from './mock-recruitment.js';
import { createMockEventRegistrationHandler, makeInitialEventRegistrationState } from './mock-event-registrations.js';
import { createMockEventAttendanceHandler, makeInitialEventAttendanceState } from './mock-event-attendance.js';

function oid(n) {
  return `675900000000000000${String(n).padStart(6, '0')}`;
}

function makeInitialState() {
  const now = new Date().toISOString();
  const rec = makeInitialRecruitmentState(oid);
  const evReg = makeInitialEventRegistrationState(oid);
  const evAtt = makeInitialEventAttendanceState(oid);
  const sampleImg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400"><rect width="640" height="400" fill="#15214b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffc634" font-family="sans-serif" font-size="24">Sample Dev Media</text></svg>',
  );

  return {
    seq: 500,
    ...rec,
    ...evReg,
    ...evAtt,
    media: [
      {
        _id: oid(1), originalFilename: 'sample-workshop-01.jpg', displayName: 'Sample Workshop Photo',
        storageProvider: 'static', storageKey: 'dev/sample-workshop-01', url: sampleImg,
        previewUrl: sampleImg, thumbnailUrl: sampleImg, mimeType: 'image/jpeg',
        width: 1280, height: 800, sizeBytes: 142000, category: 'event',
        alt: 'Sample students in lab', caption: 'Fictional dev sample photo',
        verificationStatus: 'verified', storageLifecycle: 'active', accessMode: 'public',
        attribution: { credit: 'Sample Photographer', license: 'Internal Dev' },
        __v: 0, createdAt: now, updatedAt: now,
      },
      {
        _id: oid(2), originalFilename: 'sample-pending-02.png', displayName: 'Sample Pending Poster',
        storageProvider: 'static', storageKey: 'dev/sample-pending-02', url: sampleImg,
        previewUrl: sampleImg, thumbnailUrl: sampleImg, mimeType: 'image/png',
        width: 1024, height: 1024, sizeBytes: 98000, category: 'gallery',
        alt: 'Pending verification sample', caption: 'Awaiting attribution review',
        verificationStatus: 'pending', storageLifecycle: 'active', accessMode: 'authenticated',
        attribution: {}, __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    events: [
      {
        _id: oid(10), title: 'Sample Hackathon (Dedicated Website)', slug: 'sample-hackathon-web',
        summary: 'Fictional dev event with dedicated external website and external registration.',
        description: 'Sample description for development testing.', category: 'hackathon',
        schedule: { timezone: 'Asia/Kolkata', verification: 'confirmed', startsOn: '2099-09-10', endsOn: '2099-09-11' },
        venue: 'Sample Auditorium', eventWebsiteUrl: 'https://example.edu/hackathon',
        registration: { mode: 'external', enabled: true, externalUrl: 'https://example.edu/hackathon/register', maxAttendees: null, notice: null },
        outcome: 'unconfirmed', featured: true, displayOrder: 1, coverMedia: oid(1),
        publicationStatus: 'published', publishedRevision: oid(901), __v: 0, createdAt: now, updatedAt: now,
      },
      {
        _id: oid(11), title: 'Sample Workshop (Internal Registration)', slug: 'sample-workshop-internal',
        summary: 'Fictional dev event configured for future internal registration with capacity.',
        description: 'Sample internal registration scenario.', category: 'workshop',
        schedule: { timezone: 'Asia/Kolkata', verification: 'confirmed', startsOn: '2099-10-05' },
        venue: 'CS Lab 01', eventWebsiteUrl: null,
        registration: { mode: 'internal', enabled: true, externalUrl: null, format: 'both', minTeamSize: 2, maxTeamSize: 4, maxAttendees: 60, approvalMode: 'automatic', waitlistEnabled: true, notice: null },
        outcome: 'unconfirmed', featured: false, displayOrder: 2, coverMedia: oid(1),
        publicationStatus: 'published', publishedRevision: oid(902), __v: 0, createdAt: now, updatedAt: now,
      },
      {
        _id: oid(12), title: 'Sample Open Meetup (No Registration)', slug: 'sample-open-meetup',
        summary: 'Fictional dev event with no registration required.',
        description: 'Open campus meetup.', category: 'community',
        schedule: { timezone: 'Asia/Kolkata', verification: 'confirmed', startsOn: '2025-08-20' },
        venue: 'Seminar Hall', eventWebsiteUrl: 'https://example.edu/meetup',
        registration: { mode: 'none', enabled: false, externalUrl: null, maxAttendees: null, notice: null },
        outcome: 'completed', featured: false, displayOrder: 3, coverMedia: null,
        publicationStatus: 'published', publishedRevision: oid(902), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    galleries: [
      {
        _id: oid(20), title: 'Sample Workshop Gallery', slug: 'sample-workshop-gallery',
        description: 'Fictional dev gallery.', event: oid(12), coverMedia: oid(1),
        items: [{ media: oid(1), caption: 'Sample photo', altOverride: null }],
        featured: true, attributionStatus: 'verified', displayOrder: 1,
        publicationStatus: 'published', publishedRevision: oid(903), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    projects: [
      {
        _id: oid(30), title: 'Sample Club Platform', slug: 'sample-club-platform',
        summary: 'Fictional sample project.', description: 'Sample project description.',
        category: 'web', year: 2026, technologyStack: ['React', 'Express'],
        contributors: [{ name: 'Sample Student', member: oid(50) }],
        coverMedia: oid(1), additionalMedia: [],
        repository: { url: 'https://github.com/example/sample', verificationStatus: 'verified', verifiedAt: now },
        demonstration: null, developmentStatus: 'active', featured: true, displayOrder: 1,
        publicationStatus: 'published', publishedRevision: oid(904), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    'technical-areas': [
      {
        _id: oid(40), name: 'Web & Software Development', shortName: 'Web & Software', slug: 'web-software',
        summary: 'Sample technical area.', overview: 'Sample overview.', icon: 'code-2',
        topics: ['React', 'APIs'], tools: ['Vite', 'Node.js'],
        learningActivities: [{ title: 'Coding Sprints', description: 'Weekly sample sprint.' }],
        contributionOpportunities: [{ title: 'Frontend UI', description: 'Build accessible interfaces.' }],
        displayOrder: 1, publicationStatus: 'published', publishedRevision: oid(905), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    'academic-sessions': [
      { _id: oid(60), name: '2025–2026 (Sample)', slug: '2025-2026', startsOn: '2025-07-01', endsOn: '2026-06-30', isCurrent: true, description: 'Sample current session', __v: 0, createdAt: now, updatedAt: now },
      { _id: oid(61), name: '2024–2025 (Sample)', slug: '2024-2025', startsOn: '2024-07-01', endsOn: '2025-06-30', isCurrent: false, description: 'Sample past session', __v: 0, createdAt: now, updatedAt: now },
    ],
    'team-members': [
      {
        _id: oid(50), name: 'Sample Student Lead', slug: 'sample-student-lead',
        portrait: oid(1), initials: 'SL', biography: 'Fictional dev member profile.',
        responsibilities: ['Coordinate sample workshops'], technicalInterests: ['Web', 'Systems'],
        visibility: 'public', publicationStatus: 'published', publishedRevision: oid(906), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    'team-appointments': [
      {
        _id: oid(70), member: oid(50), academicSession: oid(60), roleKey: 'technical-lead',
        designation: 'Technical Lead (Sample)', academicProgram: 'B.Tech CSE', teamGroup: 'leads',
        responsibilities: ['Lead sample technical sessions'], displayOrder: 1, isActive: true, featured: true,
        __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    announcements: [
      {
        _id: oid(80), title: 'Sample Dev Announcement', slug: 'sample-announcement',
        description: 'Fictional announcement for mock CMS testing.', category: 'club', priority: 'normal',
        cta: { label: 'Learn more', destination: '/events' }, startsAt: now, expiresAt: '2099-12-31T23:59:59.000Z',
        featured: true, publicationStatus: 'published', publishedRevision: oid(907), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    achievements: [
      {
        _id: oid(90), title: 'Sample Hackathon Recognition', slug: 'sample-recognition',
        description: 'Fictional achievement record.', category: 'competition', date: '2026-03-15',
        participants: [{ name: 'Sample Student Lead', member: oid(50) }],
        event: oid(12), project: oid(30), media: [oid(1)], verificationStatus: 'verified', displayOrder: 1,
        publicationStatus: 'draft', publishedRevision: null, __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    pages: [
      {
        _id: oid(100), page: 'home', title: 'BBS Coding Club Homepage (Sample)',
        sections: [{ key: 'hero', type: 'hero', heading: 'Where ideas become innovation.', description: 'Sample hero description.', visible: true, displayOrder: 0 }],
        seo: { title: 'BBS Coding Club', description: 'Sample SEO description.', noIndex: false },
        publicationStatus: 'published', publishedRevision: oid(908), __v: 0, createdAt: now, updatedAt: now,
      },
      {
        _id: oid(101), page: 'about', title: 'About BBS Coding Club (Sample)',
        sections: [{ key: 'origin', type: 'origin', heading: 'Why we started', description: 'Sample origin section.', visible: true, displayOrder: 0 }],
        seo: { title: 'About — BBS Coding Club', description: 'Sample about SEO.', noIndex: false },
        publicationStatus: 'published', publishedRevision: oid(909), __v: 0, createdAt: now, updatedAt: now,
      },
    ],
    settings: {
      _id: 'site-settings',
      clubName: 'BBS Coding Club (Sample)',
      institutionalAffiliation: 'BBS College of Engineering and Technology',
      description: 'Sample student-led coding community.',
      tagline: 'Build. Learn. Compete. Connect.',
      establishmentYear: 2025,
      officialEmail: 'contact@bbscodingclub.org',
      whatsappUrl: 'https://chat.whatsapp.com/sample',
      socialLinks: [],
      institutionWebsite: 'https://example.edu',
      clubLogo: oid(1),
      institutionLogo: oid(1),
      defaultSeo: { title: 'BBS Coding Club', description: 'Sample default SEO', noIndex: false },
      membership: { applicationsAvailable: false, availabilityNotice: 'Online applications are currently unavailable.' },
      footer: { description: 'Student coding community.', location: 'Prayagraj, UP', links: [] },
      privacyCharter: { title: 'Privacy Charter', sections: [{ heading: 'Overview', body: 'Sample policy text.' }] },
      codeOfConduct: { title: 'Code of Conduct', sections: [{ heading: 'Respect', body: 'Sample conduct text.' }] },
      publicationStatus: 'published',
      publishedRevision: oid(910),
      __v: 0,
      updatedAt: now,
    },
    users: [
      { _id: oid(201), fullName: 'Dev Super Admin', email: 'superadmin@bbs.dev', role: 'SUPER_ADMIN', status: 'active', mustChangePassword: false, isOwner: true, createdAt: now, lastLoginAt: now },
      { _id: oid(202), fullName: 'Dev Club Admin', email: 'admin@bbs.dev', role: 'ADMIN', status: 'active', mustChangePassword: false, isOwner: false, createdAt: now, lastLoginAt: now },
      { _id: oid(203), fullName: 'Dev Content Editor', email: 'editor@bbs.dev', role: 'EDITOR', status: 'active', mustChangePassword: false, isOwner: false, createdAt: now, lastLoginAt: null },
      { _id: oid(204), fullName: 'Dev Read Viewer', email: 'viewer@bbs.dev', role: 'VIEWER', status: 'active', mustChangePassword: false, isOwner: false, createdAt: now, lastLoginAt: null },
    ],
    revisions: {},
    auditLogs: [
      { _id: oid(301), actor: { fullName: 'Dev Super Admin', email: 'superadmin@bbs.dev', role: 'SUPER_ADMIN' }, action: 'content.publish', targetType: 'content', targetId: oid(10), summary: { contentType: 'event', slug: 'sample-hackathon-web', version: 1 }, requestId: '00000000-0000-4000-8000-000000000001', outcome: 'succeeded', createdAt: now },
    ],
  };
}

let state = makeInitialState();
let recHandler = createMockRecruitmentHandler(state, nextId, addAudit);
let evRegHandler = createMockEventRegistrationHandler(state, nextId, addAudit);
let evAttHandler = createMockEventAttendanceHandler(state, nextId, addAudit);

export function resetMockCms() {
  state = makeInitialState();
  recHandler = createMockRecruitmentHandler(state, nextId, addAudit);
  evRegHandler = createMockEventRegistrationHandler(state, nextId, addAudit);
  evAttHandler = createMockEventAttendanceHandler(state, nextId, addAudit);
}

function nextId() {
  state.seq += 1;
  return oid(state.seq);
}

function assertPerm(permissions, perm) {
  if (perm && !can(permissions, perm)) {
    throw new AdminApiError({ status: 403, code: 'FORBIDDEN', message: `Missing required permission: ${perm}` });
  }
}

function addAudit(actorEmail, action, targetType, targetId, summary = {}) {
  state.auditLogs.unshift({
    _id: nextId(),
    actor: { fullName: actorEmail || 'Mock Admin', email: actorEmail || 'admin@bbs.dev', role: 'ADMIN' },
    action,
    targetType,
    targetId: String(targetId),
    summary,
    requestId: `00000000-0000-4000-8000-${String(state.seq).padStart(12, '0')}`,
    outcome: 'succeeded',
    createdAt: new Date().toISOString(),
  });
}

function ensureRevisions(resource, id, doc) {
  const key = `${resource}:${id}`;
  if (!state.revisions[key]) {
    state.revisions[key] = doc.publishedRevision
      ? [{ _id: doc.publishedRevision, contentType: resource, contentId: String(id), version: 1, schemaVersion: 1, snapshot: JSON.parse(JSON.stringify(doc)), createdAt: doc.updatedAt }]
      : [];
  }
  return state.revisions[key];
}

export const mockCmsHandler = {
  async list(resource, params = {}, permissions = [], actorId = 'mock-admin-1') {
    const recRes = recHandler.list(resource, params, permissions, actorId);
    if (recRes) return recRes;
    const permMap = {
      events: 'events:read', galleries: 'galleries:read', media: 'media:read', projects: 'projects:read',
      'technical-areas': 'technical-areas:read', announcements: 'announcements:read', achievements: 'achievements:read',
      pages: 'pages:read', 'team-members': 'team:read', 'team-appointments': 'team:read',
      'academic-sessions': 'academic-sessions:read', 'admin/users': 'admins:read', 'audit-logs': 'audit:read',
    };
    assertPerm(permissions, permMap[resource]);

    let items = [...(state[resource === 'admin/users' ? 'users' : resource === 'audit-logs' ? 'auditLogs' : resource] ?? [])];
    if (params.search) {
      const q = String(params.search).toLowerCase();
      items = items.filter(it => JSON.stringify({ title: it.title, name: it.name, slug: it.slug, originalFilename: it.originalFilename, email: it.email, fullName: it.fullName }).toLowerCase().includes(q));
    }
    if (params.publicationStatus) items = items.filter(it => it.publicationStatus === params.publicationStatus);
    if (params.category) items = items.filter(it => it.category === params.category);
    if (params.verificationStatus) items = items.filter(it => it.verificationStatus === params.verificationStatus);
    if (params.storageLifecycle) items = items.filter(it => it.storageLifecycle === params.storageLifecycle);
    if (params.outcome && resource === 'events') items = items.filter(it => it.outcome === params.outcome);
    if (params.action && resource === 'audit-logs') items = items.filter(it => it.action === params.action);
    if (params.targetType && resource === 'audit-logs') items = items.filter(it => it.targetType === params.targetType);

    const page = Number(params.page || 1);
    const limit = Number(params.limit || 20);
    const total = items.length;
    const paged = items.slice((page - 1) * limit, page * limit);
    return { data: paged, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  },

  async get(resource, idOrPage, permissions = [], actorId = 'mock-admin-1') {
    if (resource === 'recruitment-summary') return recHandler.getSummary(permissions);
    const recRes = recHandler.get(resource, idOrPage, permissions, actorId);
    if (recRes) return recRes;
    if (resource === 'settings') {
      assertPerm(permissions, 'settings:read');
      return state.settings;
    }
    const list = state[resource] ?? [];
    const found = list.find(it => it._id === idOrPage || it.page === idOrPage);
    if (!found) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Record not found.' });
    return found;
  },

  async create(resource, body, permissions = [], actorEmail) {
    const recRes = recHandler.create(resource, body, permissions, actorEmail);
    if (recRes) return recRes;
    const createPerm = resource === 'academic-sessions' ? 'academic-sessions:manage'
      : resource.startsWith('team-') ? 'team:manage'
      : resource === 'admin/users' ? 'admins:manage'
      : `${resource}:create`;
    assertPerm(permissions, createPerm);

    const list = state[resource === 'admin/users' ? 'users' : resource];
    if (body.slug && list.some(it => it.slug === body.slug)) {
      throw new AdminApiError({ status: 409, code: 'DUPLICATE_VALUE', message: 'Slug already exists.' });
    }
    const now = new Date().toISOString();
    const created = {
      _id: nextId(),
      ...body,
      ...(resource === 'admin/users' ? { status: 'active', mustChangePassword: true, isOwner: false, lastLoginAt: null } : { publicationStatus: 'draft', publishedRevision: null }),
      __v: 0,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(created);
    addAudit(actorEmail, 'content.create', 'content', created._id, { slug: created.slug });
    return resource === 'admin/users' ? { administrator: created, temporaryPassword: 'DevTempPassword12345!' } : created;
  },

  async update(resource, idOrPage, body, permissions = [], actorEmail) {
    const recRes = recHandler.update(resource, idOrPage, body, permissions, actorEmail);
    if (recRes) return recRes;
    if (resource === 'settings') {
      assertPerm(permissions, 'settings:update');
      const sensitive = ['clubName', 'institutionalAffiliation', 'officialEmail', 'institutionWebsite', 'clubLogo', 'institutionLogo', 'privacyCharter', 'codeOfConduct'];
      if (Object.keys(body).some(k => sensitive.includes(k))) assertPerm(permissions, 'settings:manage');
      if (body.version !== undefined && body.version !== state.settings.__v) {
        throw new AdminApiError({ status: 409, code: 'CONFLICT', message: 'Settings modified concurrently.' });
      }
      const { version: _v, ...rest } = body;
      Object.assign(state.settings, rest, { __v: state.settings.__v + 1, updatedAt: new Date().toISOString() });
      addAudit(actorEmail, 'settings.update', 'siteSettings', 'site-settings', {});
      return state.settings;
    }

    const updatePerm = resource === 'academic-sessions' ? 'academic-sessions:manage'
      : resource.startsWith('team-') ? 'team:manage'
      : `${resource}:update`;
    assertPerm(permissions, updatePerm);

    const list = state[resource] ?? [];
    const idx = list.findIndex(it => it._id === idOrPage || it.page === idOrPage);
    if (idx < 0) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Record not found.' });
    const current = list[idx];
    if (body.version !== undefined && body.version !== current.__v) {
      throw new AdminApiError({ status: 409, code: 'CONFLICT', message: 'This record was modified by another administrator.' });
    }
    const { version: _v, ...rest } = body;
    const updated = { ...current, ...rest, __v: current.__v + 1, updatedAt: new Date().toISOString() };
    list[idx] = updated;
    addAudit(actorEmail, 'content.update', 'content', updated._id, { slug: updated.slug });
    return updated;
  },

  async action(resource, idOrPage, act, body = {}, permissions = [], actorEmail) {
    if (resource === 'academic-sessions' && act === 'activate') {
      assertPerm(permissions, 'academic-sessions:manage');
      const target = state['academic-sessions'].find(s => s._id === idOrPage);
      if (!target) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Session not found.' });
      state['academic-sessions'].forEach(s => { s.isCurrent = s._id === target._id; });
      addAudit(actorEmail, 'academic-session.activate', 'academicSession', target._id, { slug: target.slug });
      return target;
    }

    if (resource === 'settings' && (act === 'publish' || act === 'rollback')) {
      assertPerm(permissions, act === 'rollback' ? 'settings:manage' : 'settings:update');
      const revs = ensureRevisions('siteSettings', 'site-settings', state.settings);
      if (act === 'publish') {
        const rev = { _id: nextId(), contentType: 'siteSettings', contentId: 'site-settings', version: revs.length + 1, snapshot: JSON.parse(JSON.stringify(state.settings)), createdAt: new Date().toISOString() };
        revs.unshift(rev);
        state.settings.publicationStatus = 'published';
        state.settings.publishedRevision = rev._id;
        state.settings.__v += 1;
        addAudit(actorEmail, 'settings.publish', 'siteSettings', 'site-settings', { version: rev.version });
        return { document: state.settings, revision: rev };
      }
      const rev = revs.find(r => r._id === body.revisionId);
      if (!rev) throw new AdminApiError({ status: 404, code: 'REVISION_NOT_FOUND', message: 'Revision not found.' });
      Object.assign(state.settings, rev.snapshot, { __v: state.settings.__v + 1, updatedAt: new Date().toISOString() });
      return { document: state.settings, restoredFromVersion: rev.version };
    }

    const permVerb = act === 'unpublish' ? 'publish' : act === 'restore' ? 'archive' : act === 'rollback' ? 'update' : act;
    const perm = resource.startsWith('team-') ? 'team:manage' : `${resource}:${permVerb}`;
    assertPerm(permissions, perm);

    const list = state[resource] ?? [];
    const idx = list.findIndex(it => it._id === idOrPage || it.page === idOrPage);
    if (idx < 0) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Record not found.' });
    const doc = list[idx];
    if (body.version !== undefined && body.version !== doc.__v) {
      throw new AdminApiError({ status: 409, code: 'CONFLICT', message: 'Version conflict. Reload and retry.' });
    }

    if (act === 'publish') {
      if (resource === 'galleries' && doc.attributionStatus !== 'verified') {
        throw new AdminApiError({ status: 422, code: 'UNVERIFIED_ATTRIBUTION', message: 'Verify gallery attribution before publishing.' });
      }
      if (resource === 'achievements' && doc.verificationStatus !== 'verified') {
        throw new AdminApiError({ status: 422, code: 'UNVERIFIED_ACHIEVEMENT', message: 'Verify achievement before publishing.' });
      }
      const revs = ensureRevisions(resource, doc._id, doc);
      const rev = { _id: nextId(), contentType: resource, contentId: doc._id, version: revs.length + 1, snapshot: JSON.parse(JSON.stringify(doc)), createdAt: new Date().toISOString() };
      revs.unshift(rev);
      doc.publicationStatus = 'published';
      doc.publishedRevision = rev._id;
      doc.__v += 1;
      doc.updatedAt = new Date().toISOString();
      addAudit(actorEmail, 'content.publish', 'content', doc._id, { slug: doc.slug, version: rev.version });
      return { document: doc, revision: { _id: rev._id, version: rev.version } };
    }
    if (act === 'unpublish' || act === 'restore') {
      doc.publicationStatus = 'draft';
      doc.__v += 1;
      doc.updatedAt = new Date().toISOString();
      return doc;
    }
    if (act === 'archive') {
      doc.publicationStatus = 'archived';
      doc.__v += 1;
      doc.updatedAt = new Date().toISOString();
      return doc;
    }
    if (act === 'rollback') {
      const revs = ensureRevisions(resource, doc._id, doc);
      const rev = revs.find(r => r._id === body.revisionId);
      if (!rev) throw new AdminApiError({ status: 404, code: 'REVISION_NOT_FOUND', message: 'Revision not found.' });
      const { _id: _omit, publicationStatus: _p, publishedRevision: _pr, __v: _ov, ...snapFields } = rev.snapshot;
      Object.assign(doc, snapFields, { __v: doc.__v + 1, updatedAt: new Date().toISOString() });
      addAudit(actorEmail, 'content.rollback', 'content', doc._id, { fromVersion: rev.version });
      return { document: doc, restoredFromVersion: rev.version };
    }
    return doc;
  },

  async remove(resource, id, permissions = [], actorEmail) {
    if (resource === 'media') {
      assertPerm(permissions, 'media:delete');
      const usedInEvents = state.events.some(e => e.coverMedia === id || e.posterMedia === id);
      const usedInGalleries = state.galleries.some(g => g.coverMedia === id || g.items?.some(i => i.media === id));
      if (usedInEvents || usedInGalleries) {
        throw new AdminApiError({ status: 409, code: 'RESOURCE_IN_USE', message: 'Media is referenced by active content and cannot be deleted.' });
      }
      state.media = state.media.filter(m => m._id !== id);
      addAudit(actorEmail, 'media.delete', 'media', id, {});
      return { deleted: true, id };
    }
    const perm = resource.startsWith('team-') ? 'team:manage' : `${resource}:delete`;
    assertPerm(permissions, perm);
    state[resource] = (state[resource] ?? []).filter(it => it._id !== id);
    addAudit(actorEmail, 'content.delete', 'content', id, {});
    return { deleted: true, id };
  },

  async listRevisions(resource, idOrPage) {
    const list = resource === 'settings' ? [state.settings] : (state[resource] ?? []);
    const doc = list.find(it => it._id === idOrPage || it.page === idOrPage);
    if (!doc) return { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } };
    const revs = ensureRevisions(resource === 'settings' ? 'siteSettings' : resource, doc._id, doc);
    return { data: revs, pagination: { page: 1, limit: 20, total: revs.length, totalPages: 1 } };
  },

  async mediaAction(id, act, body = {}, permissions = [], actorEmail) {
    const media = state.media.find(m => m._id === id);
    if (!media) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Media record not found.' });
    if (act === 'verify') {
      assertPerm(permissions, 'media:verify');
      media.verificationStatus = body.verificationStatus;
      media.verificationNotes = body.verificationNotes ?? media.verificationNotes;
      media.__v += 1;
      addAudit(actorEmail, 'media.verify', 'media', media._id, { verificationStatus: media.verificationStatus });
      return media;
    }
    if (act === 'archive') {
      assertPerm(permissions, 'media:archive');
      media.storageLifecycle = 'archived';
      media.__v += 1;
      return media;
    }
    if (act === 'restore') {
      assertPerm(permissions, 'media:restore');
      media.storageLifecycle = 'active';
      media.__v += 1;
      return media;
    }
    if (act === 'references') {
      assertPerm(permissions, 'media:read');
      const events = state.events.filter(e => e.coverMedia === id || e.posterMedia === id).length;
      const galleries = state.galleries.filter(g => g.coverMedia === id || g.items?.some(i => i.media === id)).length;
      const projects = state.projects.filter(p => p.coverMedia === id).length;
      return { mediaId: id, total: events + galleries + projects, references: { events, galleries, projects, members: 0, pages: 0, achievements: 0, settings: 0, revisions: 0 } };
    }
    return media;
  },

  async uploadMedia(files, fields = {}, permissions = [], actorEmail) {
    assertPerm(permissions, 'media:upload');
    const now = new Date().toISOString();
    const results = files.map((file, index) => {
      const sampleImg = 'data:image/svg+xml;utf8,' + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="#15214b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#ffc634" font-family="sans-serif" font-size="20">${file.name.replace(/[<>&"]/g, '')}</text></svg>`,
      );
      const created = {
        _id: nextId(),
        originalFilename: file.name,
        displayName: fields.displayName || file.name,
        storageProvider: 'static',
        storageKey: `dev/${Date.now()}-${index}`,
        url: sampleImg,
        previewUrl: sampleImg,
        thumbnailUrl: sampleImg,
        mimeType: file.type || 'image/jpeg',
        width: 1200,
        height: 800,
        sizeBytes: file.size || 64000,
        category: fields.category || 'other',
        alt: fields.alt || null,
        caption: fields.caption || null,
        verificationStatus: 'pending',
        storageLifecycle: 'active',
        accessMode: 'authenticated',
        attribution: { credit: fields.credit || null, sourceUrl: fields.sourceUrl || null },
        __v: 0,
        createdAt: now,
        updatedAt: now,
      };
      state.media.unshift(created);
      addAudit(actorEmail, 'media.upload', 'media', created._id, { category: created.category });
      return { index, originalFilename: file.name, status: 'created', media: created };
    });
    return files.length === 1 ? { status: 'created', media: results[0].media } : { uploadedCount: results.length, duplicateCount: 0, failedCount: 0, results };
  },

  async adminUserAction(id, act, body = {}, permissions = []) {
    if (act === 'transfer') {
      assertPerm(permissions, 'ownership:transfer');
      state.users.forEach(u => {
        u.isOwner = u._id === body.targetId;
        if (u._id === body.targetId) u.role = 'SUPER_ADMIN';
      });
      return { transferred: true };
    }
    assertPerm(permissions, 'admins:manage');
    const user = state.users.find(u => u._id === id);
    if (!user) throw new AdminApiError({ status: 404, code: 'NOT_FOUND', message: 'Administrator not found.' });
    if (act === 'role') user.role = body.role;
    if (act === 'status') user.status = body.status;
    return user;
  },

  async recruitmentDriveAction(id, act, body, permissions, actorEmail) {
    return recHandler.driveAction(id, act, body, permissions, actorEmail);
  },
  async recruitmentApplicationAction(id, act, body, permissions, actorId, actorEmail) {
    return recHandler.applicationAction(id, act, body, permissions, actorId, actorEmail);
  },
  async assignVolunteerToEvent(volunteerId, body, permissions, actorEmail) {
    return recHandler.assignVolunteerToEvent(volunteerId, body, permissions, actorEmail);
  },
  async submitMockPublicApplication(driveSlug, body) {
    return recHandler.submitPublicApplication(driveSlug, body);
  },
  async exportRecruitmentCsv(resource, permissions) {
    return recHandler.exportCsv(resource, permissions);
  },

  async listEventRegistrations(eventId, params, permissions, actorId) {
    return evRegHandler.listEventRegistrations(eventId, params, permissions, actorId);
  },
  async submitMockPublicEventRegistration(eventSlug, body) {
    return evRegHandler.submitPublicEventRegistration(eventSlug, body);
  },
  async transitionEventRegistrationStatus(regId, body, permissions, actorId, actorEmail) {
    return evRegHandler.transitionStatus(regId, body, permissions, actorId, actorEmail);
  },
  async modifyEventRegistrationTeam(regId, body, permissions, actorId, actorEmail) {
    return evRegHandler.modifyTeam(regId, body, permissions, actorId, actorEmail);
  },
  async eventOrganizerAction(eventId, act, body, permissions, actorEmail) {
    if (act === 'list') return evRegHandler.listOrganizers(eventId, permissions);
    if (act === 'assign') return evRegHandler.assignOrganizer(eventId, body, permissions, actorEmail);
    if (act === 'remove') return evRegHandler.removeOrganizer(body.assignmentId, permissions);
    return null;
  },
  async exportEventRegistrationsCsv(eventId, permissions) {
    return evRegHandler.exportCsv(eventId, permissions);
  },

  async attendanceGet(eventId, kind, params, permissions, actorId) {
    if (kind === 'summary') return evAttHandler.getSummary(eventId, permissions, actorId);
    if (kind === 'sessions') return evAttHandler.listSessions(eventId, permissions, actorId);
    if (kind === 'eligible-attendees') return evAttHandler.listEligible(eventId, params, permissions, actorId);
    if (kind === 'records') return evAttHandler.listRecords(eventId, params, permissions, actorId);
    if (kind === 'credentials') return evAttHandler.listCredentials(eventId, permissions, actorId);
    if (kind === 'export') return evAttHandler.exportCsv(eventId, permissions, actorId);
    return null;
  },
  async attendanceMutate(action, targetId, body, permissions, actorId, actorEmail) {
    if (action === 'create-session') return evAttHandler.createSession(targetId, body, permissions, actorId, actorEmail);
    if (action === 'update-session') return evAttHandler.updateSession(targetId, body, permissions, actorId, actorEmail);
    if (action === 'check-in') return evAttHandler.checkIn(targetId, body, permissions, actorId, actorEmail);
    if (action === 'check-out') return evAttHandler.checkOut(targetId, body, permissions, actorId, actorEmail);
    if (action === 'correct') return evAttHandler.correctRecord(targetId, body, permissions, actorId, actorEmail);
    if (action === 'issue-credential') return evAttHandler.issueCredential(targetId, body, permissions, actorId, actorEmail);
    if (action === 'revoke-credential') return evAttHandler.revokeCredential(targetId, body, permissions, actorId, actorEmail);
    if (action === 'rotate-credential') return evAttHandler.rotateCredential(targetId, permissions, actorId, actorEmail);
    return null;
  },
};
