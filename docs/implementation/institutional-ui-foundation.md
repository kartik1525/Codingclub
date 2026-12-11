# BBS Coding Club institutional UI foundation

The Batch 0 baseline is Git revision `bafbcd7`. Batch 1 establishes the shared visual system and shell on `redesign/institutional-ui`. The routed page content provides the baseline for later batches.

## Design tokens

`src/styles/tokens.css` owns the palette and semantic roles. Its light theme is the default. Dark mode remaps the page, raised, control, text, border and focus roles to the same institutional family. `tailwind.config.js` exposes those roles through the existing `bbs-*` utility names and supports opacity modifiers.

| Approved color | Value | Application |
| --- | --- | --- |
| Primary Navy | `#15214B` | Utility bar, footer, light theme accent and text on gold |
| Primary Gold | `#FFC634` | Membership action, emphasis on navy and dark theme focus |
| Deep Blue | `#12184E` | Dark theme control and dialog surfaces |
| Midnight Blue | `#121452` | Dark page background |
| Royal Blue | `#294578` | Light theme links, focus and secondary accent |
| Background | `#FFFFFF` | Light theme page and control surfaces |
| Secondary Background | `#F6F7FB` | Light theme raised surface |
| Primary Text | `#111827` | Light theme main text |
| Secondary Text | `#475569` | Light theme supporting text |
| Pale Gold | `#FFF5D6` | Links and highlights on navy |

- Use `bg-bbs-bg`, `bg-bbs-surface` and `bg-bbs-raised` for page, panel and raised surfaces. Pair `bg-bbs-accent` with `text-bbs-on-accent`. The shared `membership-link` uses a gold background and navy text in both themes.
- Calculated contrast for representative pairs is **9.90:1** for navy on gold, **7.08:1** for secondary text on the light raised background, **15.73:1** for dark primary text on Midnight Blue, and **7.91:1** for dark supporting text on the hover surface. A site-wide accessibility audit belongs to final validation.
- Asap Condensed styles display headings, statistics and event titles. Poppins styles area and project titles, UI and body copy. JetBrains Mono styles the terminal and code. The [typography reference](institutional-typography.md) documents the local WOFF2 files, weight assignments and fallback stacks.
- `.page-container` sets a shared `82.5rem` maximum width and a fluid `1rem` to `2.5rem` gutter. `.section-space` provides fluid vertical spacing for shared sections. Existing page section compositions carry forward into their redesign batches.
- The Tailwind screen widths are `40rem`, `48rem`, `64rem`, `80rem` and `96rem`. The header switches at `64rem`. Controls use a `0.5rem` radius, modal panels use `1rem`, and shell interactions use 150 ms color transitions with reduced-motion overrides.

## Component architecture

| Layer | Role |
| --- | --- |
| `App` | Owns the shell and route table. Coordinates route focus, fragment placement and the two policy dialogs. |
| `InstitutionalTopBar` | Links the college affiliation and Student Portal above the sticky header. |
| `SiteHeader` and `MobileNavigation` | Share route data for desktop and mobile. The mobile menu uses a native modal dialog, visible close control, keyboard cycling, Escape dismissal and focus restoration. Desktop mode closes an open mobile menu and returns focus to the brand link. |
| `ThemeProvider` and `ThemeToggle` | Apply theme tokens and keep the established `bbs-coding-club-theme` preference. The HTML bootstrap applies a saved dark theme before React renders. |
| `SiteFooter` and `SystemModals` | Organize site routes, community and external links, the Back to top action, and the Privacy Charter and Code of Conduct. |
| `Section`, `.page-container` and `.section-space` | Provide semantic section wrappers and consistent horizontal and vertical spacing. |

The header occupies space in document flow. Scroll padding uses its `4.5rem` mobile and `5rem` desktop heights so fragment targets can land below the sticky region. Native in-page links retain their fragments. Direct and client-side fragment navigation moves focus to the destination. Lenis remains available for scrolling when reduced motion is off.

## Preservation contract

| Surface | Existing behavior to carry forward |
| --- | --- |
| Routes | `/`, `/about`, `/explore`, `/projects`, `/events`, `/team`, `/join`, and the 404 recovery view. `/departments` continues to render Explore and marks Explore active in navigation. |
| Deep links | Keep the Home section anchors, `/join#application`, and the `area`, `track` and `dept` aliases in Explore and Join. |
| Home and Explore | Keep the interactive terminal, command history, and the four technical areas and their detail interactions. |
| Events and Projects | Keep existing filters, gallery controls, registration destinations and project links. Use confirmed event status and accurate link labels as these pages are redesigned. |
| Team and Join | Keep student records, expandable profiles, contribution-area preselection and the WhatsApp entry point. The approved temporary organizing application state belongs with the later functional changes. |
| Global | Keep saved theme choices, social and email destinations, the Privacy Charter, Code of Conduct and Back to top. |

## Files

| Change | Files |
| --- | --- |
| Created | `docs/institutional-ui-foundation.md`, `src/components/InstitutionalTopBar.jsx`, `src/components/MobileNavigation.jsx`, `src/styles/shell.css`, `src/styles/tokens.css` |
| Modified entry points and design system | `index.html`, `tailwind.config.js`, `src/index.css`, `src/App.jsx`, `src/context/ThemeContext.jsx`, `src/data/navigation.js` |
| Modified shared shell | `src/components/SiteHeader.jsx`, `src/components/SiteFooter.jsx`, `src/components/SmoothScroll.jsx`, `src/components/SystemModals.jsx`, `src/components/ThemeToggle.jsx` |
| Modified existing content components for shared tokens or containers | `src/components/DepartmentDirectory.jsx`, `src/components/EventGalleryModal.jsx`, `src/components/Hero.jsx`, `src/components/NotFoundView.jsx`, `src/components/StatsSection.jsx`, `src/components/TerminalBlock.jsx` |
| Modified existing page styles and Join anchor behavior | `src/pages/AboutPage.jsx`, `src/pages/EventsPage.jsx`, `src/pages/ExplorePage.jsx`, `src/pages/HomePage.jsx`, `src/pages/JoinPage.jsx`, `src/pages/ProjectsPage.jsx`, `src/pages/TeamPage.jsx` |
| Removed in favor of the new shell | `src/components/FloatingNav.jsx`, `src/components/MenuOverlay.jsx` |

## Verification and open items

- `npm.cmd run build` passed. The bundle includes 536.25 kB of JavaScript and 59.55 kB of CSS before compression. Vite still warns about the eagerly loaded JavaScript chunk exceeding 500 kB. Route splitting belongs to Batch 5.
- Playwright with headless Chrome passed 18 checks covering desktop and mobile navigation, focus wrapping and restoration, history, theme persistence, legacy and query routes, sticky fragment placement, footer dialogs, and representative existing page interactions. The header controls fit across all eight planned widths.
- Before and after captures cover all eight route entries and the 404 view at 1440 × 900, 768 × 1024 and 375 × 812. No document-level horizontal overflow was detected in the after captures. The screenshot gallery and browser results are saved locally in the `BBS-Coding-Club-UI-Review` temporary folder.
- The existing Team portrait request returns a 404 in both builds and falls back to initials. The Join simulation, expired SIH registration display, and Privacy Charter wording about data storage are open for the approved functional changes. Confirm event photo attribution before choosing images for the homepage gallery.

## Next batch proposal

1. Replace the current hero with a navy composition featuring the club value proposition, a gold Join action, a secondary Explore action, and one verified campus or club image.
2. Follow it with community highlights, purpose and the four technical areas. Use confirmed metrics and existing technical descriptions.
3. Build event, project and student leadership previews from the current data. Use only verified photo attribution and omit expired registration actions from the homepage preview. Keep the interactive terminal secondary and close with a direct membership CTA.
4. Recheck crop, hierarchy, keyboard order and caption legibility in both themes and across the requested viewports before review.
