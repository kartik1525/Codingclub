import { Router } from 'express';
import { adminAchievementRoutes } from './achievements.js';
import { adminAnnouncementRoutes } from './announcements.js';
import { adminAuditRoutes } from './audit.js';
import { adminEventRoutes } from './events.js';
import { adminGalleryRoutes } from './galleries.js';
import { adminMediaRoutes } from './media.js';
import { adminPageRoutes } from './pages.js';
import { adminProjectRoutes } from './projects.js';
import { adminSettingsRoutes } from './settings.js';
import { adminRecruitmentModuleRoutes } from './recruitment.js';
import { adminEventRegistrationRoutes } from './event-registrations.js';
import { adminEventAttendanceRoutes } from './event-attendance.js';
import { adminAcademicSessionRoutes, adminTeamAppointmentRoutes, adminTeamMemberRoutes } from './team.js';
import { adminTechnicalAreaRoutes } from './technical-areas.js';

export function adminContentRoutes(browserAuth, origins, mediaContext = {}) {
  const router = Router();
  const { cloudinary = null } = mediaContext;
  router.use('/events', adminEventRoutes(browserAuth, origins, { cloudinary }));
  router.use('/galleries', adminGalleryRoutes(browserAuth, origins, { cloudinary }));
  router.use('/projects', adminProjectRoutes(browserAuth, origins, { cloudinary }));
  router.use('/academic-sessions', adminAcademicSessionRoutes(browserAuth, origins));
  router.use('/team-members', adminTeamMemberRoutes(browserAuth, origins, { cloudinary }));
  router.use('/team-appointments', adminTeamAppointmentRoutes(browserAuth, origins));
  router.use('/technical-areas', adminTechnicalAreaRoutes(browserAuth, origins));
  router.use('/pages', adminPageRoutes(browserAuth, origins, { cloudinary }));
  router.use('/announcements', adminAnnouncementRoutes(browserAuth, origins));
  router.use('/achievements', adminAchievementRoutes(browserAuth, origins, { cloudinary }));
  router.use('/settings', adminSettingsRoutes(browserAuth, origins, { cloudinary }));
  router.use('/media', adminMediaRoutes(browserAuth, origins, mediaContext));
  router.use('/audit-logs', adminAuditRoutes(browserAuth, origins));
  router.use('/', adminRecruitmentModuleRoutes(browserAuth, origins));
  router.use('/', adminEventRegistrationRoutes(browserAuth, origins));
  router.use('/', adminEventAttendanceRoutes(browserAuth, origins));
  return router;
}
