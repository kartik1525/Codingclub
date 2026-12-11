# Institutional typography

Batch 3.1 aligns the Coding Club’s type with BBS Group of Institutions. Asap Condensed gives the page and section hierarchy its institutional character and carries through to event titles. Poppins handles area and project card titles, reading and controls. JetBrains Mono stays with the interactive terminal and code.

## Institutional reference

Chrome inspected the public BBS homepage at 1440, 768 and 375 CSS pixels. The audit measured the text-bearing elements with `getComputedStyle` after `document.fonts.ready` and checked downloaded glyphs with Chrome DevTools. The connection could not load the site directly in Chrome, so the audit supplied public HTTPS response bodies to Chrome through curl. The institution’s published HTML, styles and font files drove the browser measurements. [BBS homepage](https://bbs.ac.in/) · [Global stylesheet](https://bbs.ac.in/_next/static/css/8c98aa9cd61aaf52.css) · [Additional stylesheet](https://bbs.ac.in/_next/static/css/50203e287b313233.css)

| Role and sample | Rendered family and weight | Size / line height | Letter spacing and case | Responsive observation |
| --- | --- | --- | --- | --- |
| Homepage H1 (“Home”) | Asap Condensed 600 | 48 / 57.6 px | Normal, authored case | Visually hidden at all three widths. The hero carousel provided no visible live-text headline for measurement. |
| Visible admissions headline | Asap Condensed 700 | 36 / 40 px | 0.9 px, authored case | Same at all three widths. |
| “Future Ready Programmes” section H2 | Asap Condensed 600 | 48 / 48 px | Normal, authored case | Same at all three widths. |
| “Events” section H2 | Asap Condensed 600 | 48 / 48 px, then 30 / 36 px | Normal, authored case | Smaller size at 375 px. |
| Programme title | Poppins 600 | 18 / 28 px | Normal, authored case | Same at all three widths. |
| Individual event title | Asap Condensed 600 | 20 / 25 px | Normal, authored case | Same at all three widths. Verified on the official `/home` route, where the event feed populated. |
| Statistics, sampled on the 25+ years highlight | Asap Condensed 600 | 48 / 48 px | Normal, authored case | Same at all three widths for this sample. |
| Body paragraph | Poppins 400 | 16 / 26 px | Normal, authored case | Same at all three widths. |
| Desktop navigation link text and mobile menu label | Poppins 600 | 12.8 / 19.2 px | Normal. Desktop sampled text transforms to uppercase, mobile menu label uses authored case. | Desktop label sampled at 1440 px, menu label at 768 and 375 px. |
| “Read More” button label | Poppins 500 | 14 / 20 px | Normal, authored case | Same at all three widths. |
| Programme introduction | Poppins 400 | 18 / 28 px | Normal, authored case | Same at all three widths. |
| Footer group heading | Asap Condensed 600 | 20 / 28 px | 0.5 px, authored case | Same at all three widths. |
| Footer link | Poppins 400 | 16 / 24 px | Normal, authored case | Same at all three widths. |

The reference uses a Google Fonts stylesheet for Asap Condensed. Poppins is served through Next.js font faces and WOFF2 preloads on `bbs.ac.in`, with a generated fallback face. The Coding Club matches the reference event and programme title roles, extending the programme treatment to area and project cards. The Club uses mixed-case navigation, a fluid headline scale and its existing section layouts. [BBS event title reference](https://bbs.ac.in/home)

## Previous and current type assignments

| Role | Batch 3 | Batch 3.1 |
| --- | --- | --- |
| Hero, page and section headings, statistics | Space Grotesk with tighter tracking | Asap Condensed 600 with neutral or light tracking. 700 for selected callouts. |
| Card titles | Space Grotesk or inherited heading family | Asap Condensed 600 for events. Poppins 600 for areas and projects. Titles can wrap across lines. |
| Body, navigation and controls | Inter | Poppins 400 for prose, 500 for compact metadata and 600 for primary labels |
| Eyebrows, metadata and tags | Mixed uppercase, expanded tracking and decorative monospace | Poppins with sentence case or proper names |
| Terminal and code | JetBrains Mono | JetBrains Mono 400–600 |

`src/styles/tokens.css` defines the shared scale. `tailwind.config.js` consumes the same families for `font-display`, `font-sans` and `font-mono`. `src/index.css` sets the base roles, with explicit component class rules for card headings that are semantically H2. Homepage, internal page and shell styles apply these tokens to the existing layout primitives.

| Token | Value or mapping |
| --- | --- |
| `--font-display` | Asap Condensed, Arial Narrow, system UI, sans-serif |
| `--font-ui` | Poppins, system UI, sans-serif |
| `--font-mono` | JetBrains Mono, UI monospace, monospace |
| `--type-hero` | `clamp(2.85rem, 5.9vw, 5.4rem)` |
| `--type-page-title` | `clamp(2.45rem, 5.35vw, 4.25rem)` |
| `--type-section-title` | `clamp(1.85rem, 3.6vw, 3rem)` |
| `--type-card-title` | `clamp(1.075rem, 1.55vw, 1.375rem)` |
| `--leading-display` / `--leading-prose` | 1.08 / 1.65 |
| `--weight-medium` / `--weight-semibold` / `--weight-display-strong` | 500 / 600 / 700 |

## Local fonts and loading

The font files are Latin WOFF2 subsets from the public Google Fonts distribution. Original SIL Open Font License notices ship in `public/fonts` for each family. Text outside the supplied character coverage uses the system fallback stacks. [Asap Condensed license](https://github.com/google/fonts/blob/main/ofl/asapcondensed/OFL.txt) · [Poppins license](https://github.com/google/fonts/blob/main/ofl/poppins/OFL.txt) · [JetBrains Mono license](https://github.com/google/fonts/blob/main/ofl/jetbrainsmono/OFL.txt)

| Asset | Weight | Bytes | Loading |
| --- | ---: | ---: | --- |
| `asap-condensed-600.woff2` | 600 | 21,280 | Preload |
| `asap-condensed-700.woff2` | 700 | 21,236 | When used |
| `poppins-400.woff2` | 400 | 7,884 | Preload |
| `poppins-500.woff2` | 500 | 7,748 | When used |
| `poppins-600.woff2` | 600 | 8,000 | When used |
| `jetbrains-mono.woff2` | 400–600 | 31,432 | When used |
| Total | | 97,580 | 29,164 bytes preloaded |

`index.html` preloads the two faces used for the first paint’s main type roles. All faces in `src/styles/fonts.css` use `font-display: swap`. Same-origin requests load the remaining faces as needed. The variable JetBrains Mono file covers both terminal weights. The build uses local assets throughout, and Playwright verifies the loaded glyphs and absence of obsolete font requests without blocking external fonts.

## Visual comparisons and regression results

The local screenshot gallery is at `%TEMP%/BBS-Coding-Club-Typography/index.html`. It contains 108 full-page captures and recorded loaded face lists for the Batch 3 baseline and Batch 3.1. Each capture waited for `document.fonts.ready` and image decoding. The baseline used cached responses for the original public font assets. The updated captures used the production build’s local fonts.

| Review size | Before and after comparison |
| --- | --- |
| Desktop, 1440 × 900 | Asap Condensed fits the existing side-by-side hero. Poppins separates card titles from section headings and aligns navigation and footer labels. |
| Tablet, 768 × 1024 | The same type hierarchy holds through the compact navigation and wrapped action groups. Event, project and team titles use the available column width. |
| Mobile, 375 × 812 | The hero wraps at word boundaries. Supporting text stays readable in the single-column flow alongside forms, cards and footer groups. |

The responsive suite covers nine routes at 320, 375, 425, 768, 1024, 1280, 1440 and 1920 px in both themes. That is 144 route, width and theme combinations. It checks overflow, heading order, control bounds and relevant sticky-header offsets. All 67 existing checks and five added typography checks passed in Chrome. The added checks cover downloaded glyphs and weights, request origins, wrapping and clipped controls. Two tests delaying font responses by 450 ms kept the measured first-load shift sum at or below 0.10 at 375 and 1440 px. These are controlled browser measurements.

The production build passed. Vite reported 2.51 kB HTML (0.94 kB gzip), 71.64 kB CSS (13.66 kB gzip) and 471.30 kB JavaScript (156.22 kB gzip), plus the separate font assets above.

## Batch 3.1 files

- Added `src/styles/fonts.css`, six WOFF2 assets and three accompanying license notices in `public/fonts/`, `tests/typography.spec.js` and this report.
- Updated `index.html`, `src/index.css`, `src/styles/tokens.css`, `src/styles/home.css`, `src/styles/internal.css` and `src/styles/shell.css`.
- Updated `src/components/Hero.jsx`, `EventGalleryModal.jsx`, `SystemModals.jsx`, `TerminalBlock.jsx` and `StrokeText.jsx` to apply the new font metrics.
- Updated `src/components/AboutBentoGrid.jsx`, `AboutSection.jsx`, `DepartmentDirectory.jsx`, `EventsSection.jsx`, `JoinSection.jsx`, `ProjectShowcase.jsx` and `TeamSection.jsx` to replace decorative monospace. Updated `src/data/projects.js` for sentence-case status labels.
- Updated `playwright.config.js`, `tests/homepage.spec.js` and `tests/internal-pages.spec.js` so responsive checks measure the normal font-loading path. Updated `docs/institutional-ui-foundation.md` with the current type assignments.
