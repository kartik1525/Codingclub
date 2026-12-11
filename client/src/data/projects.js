import { CLUB_INFO } from './clubInfo.js';

export const PROJECTS = [
  {
    id: "bbs-official-web",
    title: "BBS Coding Club Digital Platform",
    tagline: "The official web platform and community gateway built by student developers.",
    category: "Web Engineering / Design Systems",
    categoryId: "web",
    year: "2026",
    status: "Active production · Open source",
    description: "The club website is built with React and uses a shared design system across its public pages and navigation.",
    techTags: ["React", "JavaScript", "Vite", "Custom CSS", "Design Systems"],
    contributors: ["Student Core Developers"],
    image: "/assets/home.png",
    verifiedRepoUrl: CLUB_INFO.websiteRepository,
    context: "The platform brings together the club’s technical areas, activity archive, interactive terminal and membership information."
  },
  {
    id: "sih-eval-hub",
    title: "SIH Campus Evaluation Hub",
    tagline: "Internal hackathon judging rubrics and team leaderboard tool.",
    category: "Hackathon software",
    categoryId: "hackathon",
    year: "2026",
    status: "Student prototype",
    description: "An internal evaluation dashboard designed to streamline live scoring and rubric normalization for college hackathons and Smart India Hackathon internal selections.",
    techTags: ["React", "Node.js", "SQLite"],
    contributors: ["Hackathon Working Group"],
    context: "The prototype explores using a shared scoreboard and consistent rubrics instead of paper scoring during a hackathon."
  }
];

export const PROJECT_CATEGORIES = [
  { id: 'all', label: 'ALL BUILDS' },
  { id: 'web', label: 'WEB SYSTEMS' },
  { id: 'hackathon', label: 'HACKATHON MVPS' },
  { id: 'community', label: 'MEMBER REPOS' },
];
