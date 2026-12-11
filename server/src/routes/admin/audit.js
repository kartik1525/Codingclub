import { Router } from 'express';
import { z } from 'zod';
import { AUDIT_ACTIONS, AuditLog } from '../../models/audit-log.js';
import { listPaginated } from '../../services/content-lifecycle.js';
import { sendPaginated } from '../../utils/api-response.js';
import { isoDateSchema, objectId, paginationQuery } from '../../validators/content.js';
import { createAdminGuards } from './middleware.js';

const TARGET_TYPES = ['administrator', 'session', 'ownership', 'content', 'media', 'academicSession', 'teamAppointment', 'siteSettings'];

export function adminAuditRoutes(browserAuth, origins) {
  const router = Router();
  const guards = createAdminGuards(browserAuth, origins);

  router.get('/', ...guards.read('audit:read'), async (req, res) => {
    const q = paginationQuery.extend({
      actor: objectId.optional(),
      action: z.enum(Object.values(AUDIT_ACTIONS)).optional(),
      targetType: z.enum(TARGET_TYPES).optional(),
      outcome: z.enum(['succeeded', 'failed']).optional(),
      dateFrom: isoDateSchema.optional(),
      dateTo: isoDateSchema.optional(),
    }).parse(req.query);

    const filter = {};
    if (q.actor) filter.actor = q.actor;
    if (q.action) filter.action = q.action;
    if (q.targetType) filter.targetType = q.targetType;
    if (q.outcome) filter.outcome = q.outcome;
    if (q.dateFrom || q.dateTo) {
      filter.createdAt = {};
      if (q.dateFrom) filter.createdAt.$gte = q.dateFrom;
      if (q.dateTo) filter.createdAt.$lte = q.dateTo;
    }

    const skip = (q.page - 1) * q.limit;
    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(q.limit)
        .populate('actor', 'fullName email role')
        .select('_id actor action targetType targetId summary requestId outcome createdAt')
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return sendPaginated(res, items, {
      page: q.page,
      limit: q.limit,
      total,
      totalPages: Math.ceil(total / q.limit),
    });
  });

  return router;
}
