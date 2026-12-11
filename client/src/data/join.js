export const JOIN_PAGE_HEADER = {
  description: "Whether you want to learn, build, compete, or help run what we build, there's a place for you at BBS Coding Club."
};

export const JOIN_WAYS = [
  {
    description: "Get updates, meet other students, and take part in coding sessions, events and discussions."
  },
  {
    description: "Online applications are currently unavailable. Explore the roles that support workshops, hackathons and other club activities."
  }
];

export const ORGANIZING_SECTION = {
  description: "Choose a contribution area to see how the organizing team supports coding sessions, workshops and hackathons.",
  areas: [
    "COORDINATION",
    "PARTICIPANT MANAGEMENT",
    "TECHNICAL SUPPORT",
    "LOGISTICS",
    "MEDIA & OUTREACH",
    "ON-GROUND EXECUTION"
  ],
  disclaimer: "Helping organize a hackathon is separate from selection for a competing team."
};

export const CONTRIBUTION_AREAS = [
  {
    id: "technical",
    title: "Technical & Development",
    shortTitle: "TECHNICAL & CODE",
    description: "Help with technical sessions, coding workshops, problem setting, technical infrastructure, and projects.",
    activities: [
      "Coding Workshops & Code-Alongs",
      "Technical Problem Setting",
      "Project & Repository Maintenance",
      "Hands-on Peer Debugging"
    ],
    technologies: ["JavaScript / React", "Python", "C++ / Java", "Git & GitHub", "Web Standards"]
  },
  {
    id: "hackathons",
    title: "Hackathons & Innovation",
    shortTitle: "HACKATHONS",
    description: "Help brainstorm, coordinate, and execute hackathons, including team formation, logistics, technical support, and event operations.",
    activities: [
      "Hackathon Ideation & Mentoring",
      "Campus Squad Formation",
      "Rapid Prototype Demos",
      "Smart India Hackathon Prep"
    ],
    technologies: ["Rapid MVPs", "Pitch Decks", "System Scaffolding", "Demo Preparation"]
  },
  {
    id: "events-operations",
    title: "Events & Operations",
    shortTitle: "OPERATIONS",
    description: "Help arrange campus lab venues, equipment, attendee registrations, and on-ground logistics during club events.",
    activities: [
      "Lab & Venue Bookings",
      "Participant Check-in & Desk",
      "Technical Setup & Equipment",
      "Certificate Distribution"
    ],
    technologies: ["Google Forms / Sheets", "Event Scheduling", "Venue Logistics", "Coordination"]
  },
  {
    id: "community-outreach",
    title: "Community & Outreach",
    shortTitle: "COMMUNITY",
    description: "Help coordinate with classes, onboard new members, build student engagement, and collect feedback.",
    activities: [
      "Classroom Announcements",
      "New Member Onboarding",
      "Student Feedback Collection",
      "WhatsApp Discussion Moderation"
    ],
    technologies: ["WhatsApp Community", "Class Outreach", "Surveys", "Peer Engagement"]
  },
  {
    id: "content-design",
    title: "Content & Design",
    shortTitle: "DESIGN",
    description: "Help design promotional materials, announcements, banners, and maintain the club's visual branding.",
    activities: [
      "Event Posters & Banners",
      "Announcement Content",
      "Brand Consistency",
      "Presentation Visuals"
    ],
    technologies: ["Figma", "Canva", "Typography", "Editorial Layouts"]
  },
  {
    id: "media-documentation",
    title: "Media & Documentation",
    shortTitle: "MEDIA & DOCS",
    description: "Help capture event photos, videos, maintain archives, and record major club milestones.",
    activities: [
      "Event Photography & Video",
      "Media Archive Organization",
      "Milestone Highlights",
      "Activity Reports"
    ],
    technologies: ["Photography", "Media Editing", "Cloud Storage", "Documentation"]
  }
];
