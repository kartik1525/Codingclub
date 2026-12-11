import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { LoadingSkeleton } from '../components/feedback/Feedback.jsx';
import AdminLayout from '../components/layout/AdminLayout.jsx';
import { GuestOnlyRoute, RequireAuth, RequirePasswordChangeRoute, RequirePermission } from '../features/auth/RouteGuards.jsx';
import { MODULE_PLACEHOLDERS } from '../features/placeholders/moduleDefinitions.js';

const LoginPage = lazy(() => import('../features/auth/LoginPage.jsx'));
const ChangePasswordPage = lazy(() => import('../features/auth/ChangePasswordPage.jsx'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage.jsx'));
const ProfilePage = lazy(() => import('../features/profile/ProfilePage.jsx'));
const SessionsPage = lazy(() => import('../features/sessions/SessionsPage.jsx'));
const ModulePlaceholderPage = lazy(() => import('../features/placeholders/ModulePlaceholderPage.jsx'));

const EventsPage = lazy(() => import('../features/events/EventsPage.jsx'));
const EventEditorPage = lazy(() => import('../features/events/EventEditorPage.jsx'));
const EventParticipantsPage = lazy(() => import('../features/events/EventParticipantsPage.jsx'));
const EventAttendancePage = lazy(() => import('../features/events/EventAttendancePage.jsx'));
const GalleriesPage = lazy(() => import('../features/galleries/GalleriesPage.jsx'));
const GalleryEditorPage = lazy(() => import('../features/galleries/GalleryEditorPage.jsx'));
const MediaLibraryPage = lazy(() => import('../features/media/MediaLibraryPage.jsx'));
const ProjectsPage = lazy(() => import('../features/projects/ProjectsPage.jsx'));
const ProjectEditorPage = lazy(() => import('../features/projects/ProjectEditorPage.jsx'));
const TechnicalAreasPage = lazy(() => import('../features/technical-areas/TechnicalAreasPage.jsx'));
const TechnicalAreaEditorPage = lazy(() => import('../features/technical-areas/TechnicalAreaEditorPage.jsx'));
const AnnouncementsPage = lazy(() => import('../features/announcements/AnnouncementsPage.jsx'));
const AnnouncementEditorPage = lazy(() => import('../features/announcements/AnnouncementEditorPage.jsx'));
const AchievementsPage = lazy(() => import('../features/achievements/AchievementsPage.jsx'));
const AchievementEditorPage = lazy(() => import('../features/achievements/AchievementEditorPage.jsx'));
const PageEditorPage = lazy(() => import('../features/pages/PageEditorPage.jsx'));
const SiteSettingsPage = lazy(() => import('../features/settings/SiteSettingsPage.jsx'));
const TeamMembersPage = lazy(() => import('../features/team/TeamMembersPage.jsx'));
const TeamMemberEditorPage = lazy(() => import('../features/team/TeamMemberEditorPage.jsx'));
const AppointmentsPage = lazy(() => import('../features/appointments/AppointmentsPage.jsx'));
const AcademicSessionsPage = lazy(() => import('../features/academic-sessions/AcademicSessionsPage.jsx'));
const AdministratorsPage = lazy(() => import('../features/administrators/AdministratorsPage.jsx'));
const AuditLogsPage = lazy(() => import('../features/audit/AuditLogsPage.jsx'));
const RecruitmentOverviewPage = lazy(() => import('../features/recruitment/RecruitmentOverviewPage.jsx'));
const RecruitmentDrivesPage = lazy(() => import('../features/recruitment/RecruitmentDrivesPage.jsx'));
const RecruitmentDriveEditorPage = lazy(() => import('../features/recruitment/RecruitmentDriveEditorPage.jsx'));
const ApplicationsPage = lazy(() => import('../features/recruitment/ApplicationsPage.jsx'));
const ApplicationReviewPage = lazy(() => import('../features/recruitment/ApplicationReviewPage.jsx'));
const VolunteersPage = lazy(() => import('../features/volunteers/VolunteersPage.jsx'));
const EventVolunteersPage = lazy(() => import('../features/volunteers/EventVolunteersPage.jsx'));

function PageSuspense({ children }) {
  return (
    <Suspense fallback={<div className="p-6"><LoadingSkeleton lines={4} /></div>}>
      {children}
    </Suspense>
  );
}

function AdminNotFound() {
  return (
    <div className="space-y-3 py-10">
      <h1 className="font-display text-3xl font-semibold text-ink">Page not found</h1>
      <p className="text-sm text-muted">The requested CMS route does not exist.</p>
      <Link to="/" className="inline-block text-sm font-medium text-navy underline dark:text-gold">
        Return to Dashboard
      </Link>
    </div>
  );
}

export function AdminRouter() {
  return (
    <PageSuspense>
      <Routes>
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
        </Route>

        <Route element={<RequirePasswordChangeRoute />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route element={<AdminLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/sessions" element={<SessionsPage />} />

            <Route path="/events" element={<RequirePermission permission="events:read"><EventsPage /></RequirePermission>} />
            <Route path="/events/new" element={<RequirePermission permission="events:create"><EventEditorPage /></RequirePermission>} />
            <Route path="/events/:id" element={<RequirePermission permission="events:read"><EventEditorPage /></RequirePermission>} />
            <Route path="/events/:id/participants" element={<EventParticipantsPage />} />
            <Route path="/events/:id/attendance" element={<EventAttendancePage />} />

            <Route path="/galleries" element={<RequirePermission permission="galleries:read"><GalleriesPage /></RequirePermission>} />
            <Route path="/galleries/new" element={<RequirePermission permission="galleries:create"><GalleryEditorPage /></RequirePermission>} />
            <Route path="/galleries/:id" element={<RequirePermission permission="galleries:read"><GalleryEditorPage /></RequirePermission>} />

            <Route path="/media" element={<RequirePermission permission="media:read"><MediaLibraryPage /></RequirePermission>} />

            <Route path="/projects" element={<RequirePermission permission="projects:read"><ProjectsPage /></RequirePermission>} />
            <Route path="/projects/new" element={<RequirePermission permission="projects:create"><ProjectEditorPage /></RequirePermission>} />
            <Route path="/projects/:id" element={<RequirePermission permission="projects:read"><ProjectEditorPage /></RequirePermission>} />

            <Route path="/technical-areas" element={<RequirePermission permission="technical-areas:read"><TechnicalAreasPage /></RequirePermission>} />
            <Route path="/technical-areas/new" element={<RequirePermission permission="technical-areas:create"><TechnicalAreaEditorPage /></RequirePermission>} />
            <Route path="/technical-areas/:id" element={<RequirePermission permission="technical-areas:read"><TechnicalAreaEditorPage /></RequirePermission>} />

            <Route path="/announcements" element={<RequirePermission permission="announcements:read"><AnnouncementsPage /></RequirePermission>} />
            <Route path="/announcements/new" element={<RequirePermission permission="announcements:create"><AnnouncementEditorPage /></RequirePermission>} />
            <Route path="/announcements/:id" element={<RequirePermission permission="announcements:read"><AnnouncementEditorPage /></RequirePermission>} />

            <Route path="/achievements" element={<RequirePermission permission="achievements:read"><AchievementsPage /></RequirePermission>} />
            <Route path="/achievements/new" element={<RequirePermission permission="achievements:create"><AchievementEditorPage /></RequirePermission>} />
            <Route path="/achievements/:id" element={<RequirePermission permission="achievements:read"><AchievementEditorPage /></RequirePermission>} />

            <Route path="/pages/home" element={<RequirePermission permission="pages:read"><PageEditorPage page="home" /></RequirePermission>} />
            <Route path="/pages/about" element={<RequirePermission permission="pages:read"><PageEditorPage page="about" /></RequirePermission>} />

            <Route path="/settings" element={<RequirePermission permission="settings:read"><SiteSettingsPage /></RequirePermission>} />

            <Route path="/team/members" element={<RequirePermission permission="team:read"><TeamMembersPage /></RequirePermission>} />
            <Route path="/team/members/new" element={<RequirePermission permission="team:manage"><TeamMemberEditorPage /></RequirePermission>} />
            <Route path="/team/members/:id" element={<RequirePermission permission="team:read"><TeamMemberEditorPage /></RequirePermission>} />
            <Route path="/team/appointments" element={<RequirePermission permission="team:read"><AppointmentsPage /></RequirePermission>} />
            <Route path="/academic-sessions" element={<RequirePermission permission="academic-sessions:read"><AcademicSessionsPage /></RequirePermission>} />

            <Route path="/administrators" element={<RequirePermission permission="admins:read"><AdministratorsPage /></RequirePermission>} />
            <Route path="/audit-logs" element={<RequirePermission permission="audit:read"><AuditLogsPage /></RequirePermission>} />

            <Route path="/recruitment" element={<RequirePermission permission="recruitment:read"><RecruitmentOverviewPage /></RequirePermission>} />
            <Route path="/recruitment/drives" element={<RequirePermission permission="recruitment:read"><RecruitmentDrivesPage /></RequirePermission>} />
            <Route path="/recruitment/drives/new" element={<RequirePermission permission="recruitment:manage"><RecruitmentDriveEditorPage /></RequirePermission>} />
            <Route path="/recruitment/drives/:id" element={<RequirePermission permission="recruitment:read"><RecruitmentDriveEditorPage /></RequirePermission>} />
            <Route path="/recruitment/applications" element={<RequirePermission permission="applications:read"><ApplicationsPage /></RequirePermission>} />
            <Route path="/recruitment/reviews" element={<ApplicationsPage assignedOnly />} />
            <Route path="/recruitment/applications/:id" element={<ApplicationReviewPage />} />
            <Route path="/volunteers" element={<RequirePermission permission="volunteers:read"><VolunteersPage /></RequirePermission>} />
            <Route path="/event-volunteers" element={<RequirePermission permission="event-volunteers:read"><EventVolunteersPage /></RequirePermission>} />

            {MODULE_PLACEHOLDERS.map(mod => (
              <Route
                key={mod.path}
                path={mod.path}
                element={
                  <RequirePermission permission={mod.permission}>
                    <ModulePlaceholderPage {...mod} />
                  </RequirePermission>
                }
              />
            ))}
            <Route path="*" element={<AdminNotFound />} />
          </Route>
        </Route>
      </Routes>
    </PageSuspense>
  );
}
