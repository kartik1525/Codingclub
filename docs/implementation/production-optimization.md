# Production Performance, Asset Optimization & SEO (Batch 5)

## 1. Media & Asset Optimization

- **Duplicate & Unused Cleanup**: Removed 15 byte-identical duplicates and unreferenced files from `public/` (including `mljam2025/IMG20250913*.jpg`, `github2025/WhatsApp Image*.jpg`, redundant `cover.jpg` copies, `favicon.jpg`, `icons.svg`, `bbs-campus-aerial.png`, `hackathon.jpg`, `workshop.jpg`, and duplicate root/asset logos). Disputed Yukti photography remains excluded from the public build.
- **Format & Dimension Optimization**:
  - Resized oversized 12 MP event photos (`mljam2025/*`, `sih-2026/02.jpg`, `sih-2026/04.jpg`) to max 1400px on the longest edge and re-encoded with MozJPEG.
  - Resized team portraits (`public/assets/team/*`) to max 480px and converted `krishna.jpeg` from PNG to JPEG.
  - Replaced the 312.8 kB base64-embedded `public/favicon.svg` with a 306-byte vector SVG mark.
  - Generated 96px logo variants (`bbs-logo-96.webp`, `bbs-logo-96.jpg`, `bbs-college-logo-96.webp`) for the 40–44px header/footer marks while keeping `public/bbs-logo.jpg` (512×512, 22.4 kB) for social/touch metadata.
- **Responsive Delivery (`<ResponsivePicture>`)**: Added `src/components/ResponsivePicture.jsx` to serve WebP `<source>` elements with `srcSet` and `sizes` (e.g. `640w` / `1024w` / `800w` / `1400w`) and optimized JPEG/PNG fallbacks. The homepage hero image uses `fetchPriority="high"` without lazy loading; below-the-fold and internal-page images use `loading="lazy"` and `decoding="async"` with explicit dimensions.
- **Total `public/` Footprint**: Reduced from **43.93 MB** (46,069,134 bytes) to **4.79 MB** (5,023,684 bytes, including generated WebP variants) — an **89.1% reduction**.

## 2. JavaScript & CSS Optimization

- **GSAP Removal**: Replaced the single active GSAP hero fade-up in `src/components/Hero.jsx` with a CSS `@keyframes heroPhotoReveal` animation (respecting `prefers-reduced-motion: reduce`), and replaced `gsap.ticker` / `ScrollTrigger` in `src/components/SmoothScroll.jsx` and `src/App.jsx` with native `requestAnimationFrame`. Removed `gsap` from `package.json`.
- **Conditional Lenis Loading**: `SmoothScroll.jsx` now dynamically imports `lenis` and `lenis/dist/lenis.css` only when `prefers-reduced-motion: no-preference` is active.
- **Route & Modal Code Splitting**:
  - Kept `HomePage` eager for fast initial LCP; lazy-loaded `AboutPage`, `ExplorePage`, `ProjectsPage`, `EventsPage`, `TeamPage`, `JoinPage`, `NotFoundView`, `PrivacyModal`, `TermsModal`, and `EventGalleryModal` via `React.lazy` and `Suspense`.
  - Added `RouteErrorBoundary` and `RouteFallback` in `src/App.jsx` for async route error recovery and loading states.
- **Dead Code & CSS Cleanup**: Removed 16 unreachable legacy files from `src/` (preventing Tailwind from compiling unused utility classes), removed unused animations (`marquee-scroll`, `pulse-ring`, `cursor-blink`) from `tailwind.config.js`, and removed unused `.subtle-grid`, `.section-grid`, `.directory-panel-fade`, and `#terminal` rules from `src/index.css`.

### Before / After Build Output

| Metric | Batch 4 Baseline | Batch 5 Result | Change |
| --- | --- | --- | --- |
| Entry JS (`dist/assets/index-*.js`) | 467.51 kB | 294.00 kB (94.32 kB gzip) | -37.1% |
| Entry CSS (`dist/assets/index-*.css`) | 65.78 kB | 38.79 kB (8.45 kB gzip) | -41.0% |
| `public/` Total Size | 43.93 MB | 4.79 MB (incl. WebP) | -89.1% |

## 3. Font Performance

- Preserved self-hosted WOFF2 fonts (`Asap Condensed` 600/700, `Poppins` 400/500/600, `JetBrains Mono` 400–600) with `font-display: swap` and OFL license files in `public/fonts/`.
- Kept targeted `<link rel="preload">` in `index.html` strictly to the two critical above-the-fold fonts (`asap-condensed-600.woff2` and `poppins-400.woff2`).

## 4. SEO, Static Prerendering & Hosting Readiness

- **Route Metadata (`src/data/seo.js`)**: Centralized per-route `<title>`, `<meta name="description">`, `<meta name="robots">`, Open Graph, and Twitter/X tags, plus client-side synchronization in `src/App.jsx` (mapping `/departments` canonical to `/explore` and `*` to `noindex, nofollow`).
- **Static Prerendering (`scripts/seo-prerender.mjs`)**: Runs automatically as part of `npm run build` (`vite build && node scripts/seo-prerender.mjs`). Generates route-specific HTML files (`dist/index.html`, `dist/about/index.html`, `dist/explore/index.html`, `dist/projects/index.html`, `dist/events/index.html`, `dist/team/index.html`, `dist/join/index.html`, `dist/404.html`) with crawler-discoverable `<head>` tags and JSON-LD structured data (`Organization` on `/`, `ItemList` on `/events` and `/projects`), plus `dist/robots.txt`.
- **Environment-Driven Canonical Origin (`VITE_SITE_URL`)**: Removed the unconfigured `https://bbscodingclub.org/` placeholder from `index.html`. When `VITE_SITE_URL` is set to a valid non-localhost HTTP(S) origin at build time (see `.env.example`), `seo-prerender.mjs` emits `<link rel="canonical">`, `og:url`, absolute `og:image`/`twitter:image` URLs, `dist/sitemap.xml`, and the `Sitemap:` directive in `robots.txt`. When unset, canonical/sitemap/localhost URLs are safely omitted.
- **Hosting Config**: Preserved `public/_redirects` (`/* /index.html 200`) for SPA fallback routes and added `public/_headers` with immutable 1-year caching for `/assets/*` and `/fonts/*` and `must-revalidate` for HTML, `robots.txt`, and `sitemap.xml`. Hosts that do not read `_headers` (e.g. GitHub Pages, Nginx, S3/CloudFront) must configure equivalent `Cache-Control` headers at the CDN/server layer.
