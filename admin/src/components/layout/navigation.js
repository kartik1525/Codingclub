import {
  Award, CalendarDays, ClipboardCheck, ClipboardList, Compass, FolderKanban,
  GraduationCap, HandHeart, Home, Images, Info, LayoutDashboard, Megaphone,
  ScrollText, Settings, ShieldCheck, UserCheck, UserCircle, Users, UsersRound,
} from 'lucide-react';

export const ADMIN_NAV_GROUPS = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: null, exact: true },
    ],
  },
  {
    id: 'content',
    label: 'Content Management',
    items: [
      { to: '/events', label: 'Events', icon: CalendarDays, permission: 'events:read' },
      { to: '/galleries', label: 'Galleries', icon: Images, permission: 'galleries:read' },
      { to: '/media', label: 'Media Library', icon: Images, permission: 'media:read' },
      { to: '/projects', label: 'Projects', icon: FolderKanban, permission: 'projects:read' },
      { to: '/technical-areas', label: 'Technical Areas', icon: Compass, permission: 'technical-areas:read' },
      { to: '/announcements', label: 'Announcements', icon: Megaphone, permission: 'announcements:read' },
      { to: '/achievements', label: 'Achievements', icon: Award, permission: 'achievements:read' },
    ],
  },
  {
    id: 'website',
    label: 'Website Management',
    items: [
      { to: '/pages/home', label: 'Homepage', icon: Home, permission: 'pages:read' },
      { to: '/pages/about', label: 'About Page', icon: Info, permission: 'pages:read' },
      { to: '/settings', label: 'Site Settings', icon: Settings, permission: 'settings:read' },
    ],
  },
  {
    id: 'community',
    label: 'Community & Recruitment',
    items: [
      { to: '/recruitment', label: 'Recruitment Overview', icon: ClipboardList, permission: 'recruitment:read', exact: true },
      { to: '/recruitment/drives', label: 'Recruitment Drives', icon: ClipboardCheck, permission: 'recruitment:read' },
      { to: '/recruitment/applications', label: 'Applications', icon: UsersRound, permission: 'applications:read' },
      { to: '/recruitment/reviews', label: 'Assigned Reviews', icon: UserCheck, permission: null },
      { to: '/volunteers', label: 'Permanent Volunteers', icon: HandHeart, permission: 'volunteers:read' },
      { to: '/event-volunteers', label: 'Event Volunteers', icon: CalendarDays, permission: 'event-volunteers:read' },
      { to: '/team/members', label: 'Team Members', icon: Users, permission: 'team:read' },
      { to: '/team/appointments', label: 'Leadership Appointments', icon: UserCheck, permission: 'team:read' },
      { to: '/academic-sessions', label: 'Academic Sessions', icon: GraduationCap, permission: 'academic-sessions:read' },
    ],
  },
  {
    id: 'administration',
    label: 'Administration',
    items: [
      { to: '/administrators', label: 'Administrators', icon: UsersRound, permission: 'admins:read' },
      { to: '/audit-logs', label: 'Audit Logs', icon: ScrollText, permission: 'audit:read' },
      { to: '/sessions', label: 'Security & Sessions', icon: ShieldCheck, permission: null },
      { to: '/profile', label: 'My Profile', icon: UserCircle, permission: null },
    ],
  },
];
