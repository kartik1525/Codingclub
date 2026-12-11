# Batch 3 internal-page redesign

Batch 3 extends the established BBS palette, typography, containers and sticky-header behavior to the internal routes. The shared `PageHeader` uses a short navy band, a Home breadcrumb and a gold rule. Internal styles use the existing theme tokens. The homepage and global shell use their existing implementations.

## Architecture and page decisions

| Route | Layout and behavior |
| --- | --- |
| `/about` | Alternating photographs and editorial copy frame the founding story, institutional affiliation and club culture. Learn, Build, Compete and Connect retain their destinations. Verified community figures sit in a separate navy band, followed by the membership actions. |
| `/explore`, `/departments` | A programme directory places four keyboard-operable area selectors beside the chosen overview, topics, tools and activities. The `area`, `track` and `dept` aliases retain their precedence. The contribution link preselects the corresponding organizing area on Join. |
| `/events` | Category and status filters expose their pressed state and announce the result count. A dated list separates upcoming events from event history. Stable article IDs preserve fragment navigation. Archived photo destinations use the shared gallery. |
| `/projects` | The public website build has an editorial screenshot feature. The evaluation hub is text-led and retains its prototype status, stack and context. Both retain their records and category filters. The member invitation points to the verified club repository and existing club email. |
| `/team` | The president is featured above the three existing member groups. All ten profiles retain their responsibilities and use the common square portrait component. The existing GitHub, LinkedIn and email values are club-wide, so they appear under that label. |
| `/join` | Two entry paths direct students to WhatsApp or organizing roles. The contribution selector, form dropdown and query aliases stay synchronized. `/join#application` still lands on the organizing section. The existing local preview is described truthfully before and after use. |
| Unknown routes | The recovery page explains the missing address and offers Home, Explore and Events. |

Shared components include `PageHeader` with breadcrumbs, `FilterBar`, `EmptyState`, `CallToAction`, `ActionLink`, `EventCard` and `ProjectCard`. `MemberPortrait`, the date-aware event presentation and the gallery modal carry forward from Batch 2. The gallery modal now also supports an empty archived gallery and keeps focus restoration, keyboard and swipe controls.

## Content and compatibility decisions

- The campus and student photographs come from the existing BBS site assets. The Events photo attribution review used local records, file grouping and available image metadata. Git & GitHub and ML Study Jam use allowlisted photos. A cross-filed ML photo is withheld. The Yukti archive date says November 23, 2025, while photos in that set carry February 2026 timestamps. Its gallery destination remains available with an empty-photo message pending attribution confirmation. SIH has no published imagery in this redesign.
- The SIH listing remains in history as status unconfirmed and registration closed. Completed records alone appear under the Completed filter. Existing external registration destinations remain available for eligible upcoming records.
- The website links to its verified public repository. The evaluation hub has no verified source or live demo yet. The existing member invitation remains visible when the member-repository filter has no published entries.
- The known missing Team portrait stays in the existing initials fallback and triggers no asset request. The portrait component also handles unexpected load failures.
- Join retains its local preview, contribution fields and existing WhatsApp path. The approved temporary unavailable state and Privacy Charter correction are **production blockers for Batch 4**.

## Batch 3 file inventory

| Change | Files |
| --- | --- |
| Created | `src/components/InternalPage.jsx`, `src/components/EventCard.jsx`, `src/components/ProjectCard.jsx`, `src/styles/internal.css`, `src/data/areaQuery.js`, `src/data/eventMedia.js`, `tests/internal-pages.spec.js`, `docs/internal-pages-redesign.md` |
| Modified | `src/pages/AboutPage.jsx`, `src/pages/ExplorePage.jsx`, `src/pages/EventsPage.jsx`, `src/pages/ProjectsPage.jsx`, `src/pages/TeamPage.jsx`, `src/pages/JoinPage.jsx`, `src/components/NotFoundView.jsx`, `src/components/EventGalleryModal.jsx`, `src/data/projects.js`, `playwright.config.js` |
| Removed | None in Batch 3 |

## Validation and visual review

The baseline consists of 48 full-page captures across eight route entries at 1440 × 900, 768 × 1024 and 375 × 812, in light and dark themes. The local gallery is `BBS-Coding-Club-Batch-3/index.html` in the user’s temporary directory. Its final captures use the same viewport and theme combinations.

The first browser run stalled on remote font requests. With those requests isolated, the unmodified 42-check suite passed before the redesign. The permanent suite can use installed Chrome via `BBS_BROWSER_CHANNEL=chrome` and the same test-only isolation via `BBS_TEST_OFFLINE_FONTS=1`. The screenshot captures use the normal font configuration. Failure screenshots and error-context Markdown are retained in the review folder. No external registration or application forms were submitted.

- All 67 Playwright checks passed in headless Chrome, including the original 42. The responsive matrix covered 128 route, theme and width combinations. Checks included viewport overflow, clipped controls and headings, heading order, header contrast, decoded images and first-party browser errors. Separate interaction checks exercised sticky fragments, keyboard focus, selection, gallery swipe and focus restoration, and preserved theme state.
- The production build emitted **471.39 kB JavaScript** (**156.26 kB gzip**) and **69.69 kB CSS** (**13.40 kB gzip**). The comparison baseline was 508.54 kB JavaScript and 66.77 kB CSS before compression.
- The gallery contains 48 before and 48 after captures, with linked full pages and retained diagnostics from earlier runs.

## Proposed Batch 4

1. Replace the local organizing-team preview with the approved unavailable state while preserving `/join#application`, contribution preselection and WhatsApp entry.
2. Correct the Privacy Charter’s data-handling claims to match the deployed behavior.
3. Confirm the SIH outcome and disputed event photography with the club. Publish archive changes only when confirmed.
4. Extend and rerun regression checks for the unavailable state, Charter access, application anchors and existing community destinations.
