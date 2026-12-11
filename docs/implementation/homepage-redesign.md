# Batch 2 homepage redesign

The visual baseline is the accepted Batch 1 homepage on `redesign/institutional-ui`. Batch 2 uses its institutional tokens, sticky navigation, theme preference and footer.

## Composition and architecture

| Order | Section | Implementation |
| --- | --- | --- |
| 1 | `#hero` | `Hero` pairs a navy editorial headline with a student group photograph from the existing About data. The Join action uses the gold membership style and Explore links to `#areas`. |
| 2 | `#stats` | `StatsSection` presents the three relevant records marked verified in the club statistics data. The compact strip distinguishes the wider membership from core organizers. |
| 3 | `#about` | The campus building and a short introduction lead into Learn, Build, Compete and Connect. Each principle retains its original route. |
| 4 | `#areas` | `HomeAreas` gives all four technical areas consistent Lucide icons and selector links. Keyboard-operable topic previews complement the existing `/explore?area=` destinations. |
| 5 | `#events` | `EventPreview` supports an image-led feature and text-first entries. It reads the shared date-aware event presentation used by Events. |
| 6 | `#projects` | The existing club-site screenshot illustrates the production website. The evaluation hub uses a text-led prototype entry. The website links to the public source repository and the prototype links to its existing overview. |
| 7 | `#team` | `CoreLeadershipRoster` uses `MemberPortrait` for consistent cropping and initials fallback. Expandable details preserve responsibilities and contacts. |
| 8 | `#gallery` | Three locally attributed photographs from the Git & GitHub workshop open the shared `EventGalleryModal`. The archive link lands on that workshop’s Events card. |
| 9 | `#terminal` | The retained terminal supports the original commands, history, Enter submission and quick commands. Long input wraps on narrow screens and output is announced as a log. |
| 10 | `#join` | The closing membership section routes to Join and the existing WhatsApp group. |

Navy frames the hero and gallery. White and soft surfaces keep the technical and archival sections distinct. The hero photograph keeps its full group composition at each breakpoint. A short GSAP photo entrance runs only when motion is enabled, with cleanup on unmount. The headline and actions render immediately. Native anchor navigation retains the Batch 1 sticky-header offset.

## Source and compatibility decisions

- The About record identifies the student-group photograph. Existing homepage data identifies the campus exterior. The Git & GitHub event record and its media directory agree on the workshop images. The homepage uses no photographs from the series with conflicting attribution.
- Event status is evaluated against the date in `Asia/Kolkata`. Completed records are presented as archived. The elapsed SIH notice remains visible with its status unconfirmed, and the expired registration action is suppressed on both Home and Events.
- The repository connector confirmed that `kartik1525/Codingclub` is public. The evaluation hub still needs a verified repository or live demo. The earlier club-site screenshot is labeled as such.
- The full Team route retains its existing initials fallback and skips requesting the known missing Akarshit Singh portrait. The shared event dialog now manages focus through the browser’s native modal behavior and retains arrow, Escape and swipe controls.

## Batch 2 file inventory

| Change | Files |
| --- | --- |
| New homepage components and styles | `src/components/EventPreview.jsx`, `src/components/HomeAreas.jsx`, `src/components/MemberPortrait.jsx`, `src/styles/home.css` |
| Revised homepage composition | `src/pages/HomePage.jsx`, `src/components/Hero.jsx`, `src/components/StatsSection.jsx`, `src/components/CoreLeadershipRoster.jsx`, `src/components/TerminalBlock.jsx`, `src/data/home.js` |
| Shared compatibility | `src/data/eventPresentation.js` (new), `src/components/EventGalleryModal.jsx`, `src/pages/EventsPage.jsx`, `src/data/team.js`, `src/index.css` |
| Regression tooling | `playwright.config.js`, `tests/helpers.js`, `tests/shell.spec.js` and `tests/homepage.spec.js` (new), `.gitignore`, `package.json`, `package-lock.json` |
| Review documentation | `docs/homepage-redesign.md` (new) |

## Verification and visual review

Run `npm run test:e2e` with Chromium installed by Playwright. The suite builds first and uses Vite preview. Set `BBS_BROWSER_CHANNEL=chrome` to use an installed Chrome browser. For visual review, set `BBS_HOME_REVIEW_DIR` to an output directory before running. The homepage matrix captures full pages at 1440 × 900, 768 × 1024 and 375 × 812 in both themes. Playwright stores failed-test screenshots and error-context Markdown in `test-results`.

The local review gallery is `BBS-Coding-Club-Batch-2/index.html` in the user’s temporary directory. It pairs the Batch 1 light-theme baseline with the redesigned full-page light and dark captures. The first-run diagnostics are available from the same gallery folder.

- All 42 Playwright checks passed in headless Chrome, including the 18 Batch 1 regressions. The homepage matrix exercised all eight requested widths in both themes. Layout checks covered hero text and controls, image loading, square portrait frames, document overflow and representative text contrast. Interaction checks covered deep links, route actions, event expiry, gallery focus, theme preferences, reduced motion and the terminal.
- The production build passed. Vite emitted 508.54 kB of JavaScript and 66.77 kB of CSS before compression. The JavaScript entry still exceeds Vite’s default 500 kB warning threshold.
- Browser verification covered Chrome. Internal-page redesign, the organizing-team application’s unavailable state and Privacy Charter copy remain follow-up work under the approved batch boundaries.

## Proposed Batch 3

1. Apply the homepage editorial hierarchy to About and Explore while retaining their deep links and technical details.
2. Reuse the event status model, preview and gallery on Events. Add useful filter empty states and preserve archive anchors. Apply the project imagery and verified-link rules to Projects.
3. Carry the portrait treatment to Team and simplify Join around WhatsApp and contribution paths. Implementation of the approved unavailable application state and changes to the Privacy Charter should follow the agreed functional scope.
4. Capture each route in both themes and extend the regression checks for the redesigned internals before review.
