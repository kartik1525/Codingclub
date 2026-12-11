import { CLUB_INFO } from './clubInfo.js';

export const INSTITUTIONAL_LINKS = {
  college: 'https://bbs.ac.in/',
  portal: 'https://erp.bbs.ac.in/',
};

export const HEADER_NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
  { label: 'Explore', path: '/explore' },
  { label: 'Projects', path: '/projects' },
  { label: 'Events', path: '/events' },
  { label: 'Team', path: '/team' },
];

export const HEADER_CTA = { label: 'Join Us', path: '/join' };

export const FOOTER_NAV = {
  explore: [
    { label: 'Home', path: '/' },
    { label: 'About', path: '/about' },
    { label: 'Areas We Explore', path: '/explore' },
    { label: 'Projects', path: '/projects' },
    { label: 'Events', path: '/events' },
  ],
  community: [
    { label: 'Core Team', path: '/team' },
    { label: 'Community Highlights', path: '/#stats' },
    { label: 'Workshops', path: '/events' },
    { label: 'Join Community', path: '/join' },
  ],
  connect: [
    { label: 'Website repository', href: CLUB_INFO.websiteRepository },
    { label: 'Instagram', href: CLUB_INFO.socials.instagram },
    { label: 'Email', href: `mailto:${CLUB_INFO.socials.email}` },
  ],
  description: 'A student developer community at BBS College of Engineering & Technology, where peers learn together, build projects, and experiment with technology.',
};
