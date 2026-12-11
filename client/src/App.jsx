import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route, useLocation, useNavigationType } from 'react-router-dom';
import InstitutionalTopBar from './components/InstitutionalTopBar.jsx';
import SiteHeader from './components/SiteHeader.jsx';
import SiteFooter from './components/SiteFooter.jsx';
import SmoothScroll from './components/SmoothScroll.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { getRouteSeo, normalizeSiteOrigin } from './data/seo.js';
import { queryClient } from './lib/queryClient.js';
import HomePage from './pages/HomePage.jsx';

const AboutPage = lazy(() => import('./pages/AboutPage.jsx'));
const ExplorePage = lazy(() => import('./pages/ExplorePage.jsx'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage.jsx'));
const EventsPage = lazy(() => import('./pages/EventsPage.jsx'));
const TeamPage = lazy(() => import('./pages/TeamPage.jsx'));
const JoinPage = lazy(() => import('./pages/JoinPage.jsx'));
const NotFoundView = lazy(() => import('./components/NotFoundView.jsx'));
const PrivacyModal = lazy(() => import('./components/SystemModals.jsx').then(m => ({ default: m.PrivacyModal })));
const TermsModal = lazy(() => import('./components/SystemModals.jsx').then(m => ({ default: m.TermsModal })));

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps) {
    if (prevProps.locationKey !== this.props.locationKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="section-space">
          <div className="page-container in-empty">
            <h1>Unable to load this page</h1>
            <p>A network or module error interrupted navigation. Reload the page to try again.</p>
            <button type="button" className="membership-link" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function RouteFallback() {
  return (
    <div className="section-space" role="status" aria-live="polite">
      <div className="page-container">
        <p className="text-sm text-bbs-muted">Loading page…</p>
      </div>
    </div>
  );
}

function RouteScroll() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previousLocation = useRef(location);

  useEffect(() => {
    const seo = getRouteSeo(location.pathname);
    document.title = seo.title;

    const descTag = document.querySelector('meta[name="description"]');
    if (descTag) descTag.setAttribute('content', seo.description);

    const robotsTag = document.querySelector('meta[name="robots"]');
    if (robotsTag) robotsTag.setAttribute('content', seo.robots);

    const siteOrigin = normalizeSiteOrigin(import.meta.env.VITE_SITE_URL);
    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (siteOrigin && seo.canonicalPath) {
      const href = `${siteOrigin}${seo.canonicalPath}`;
      if (canonicalLink) {
        canonicalLink.setAttribute('href', href);
      } else {
        const link = document.createElement('link');
        link.rel = 'canonical';
        link.href = href;
        document.head.appendChild(link);
      }
    } else if (canonicalLink) {
      canonicalLink.remove();
    }
  }, [location.pathname]);

  useEffect(() => {
    const previous = previousLocation.current;
    const { pathname, search, hash } = location;
    previousLocation.current = location;

    let observer;
    let timeoutId;
    const focusAndScrollTarget = (target) => {
      if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'start' });
    };

    const frame = requestAnimationFrame(() => {
      let fragment = hash.slice(1);
      try {
        fragment = decodeURIComponent(fragment);
      } catch {
        // A malformed fragment can still match an element ID as written.
      }

      const target = fragment && document.getElementById(fragment);
      if (target) {
        focusAndScrollTarget(target);
      } else if (fragment) {
        const main = document.getElementById('main-content');
        if (main) {
          observer = new MutationObserver(() => {
            const resolved = document.getElementById(fragment);
            if (resolved) {
              observer.disconnect();
              clearTimeout(timeoutId);
              requestAnimationFrame(() => focusAndScrollTarget(resolved));
            }
          });
          observer.observe(main, { childList: true, subtree: true });
          timeoutId = setTimeout(() => observer?.disconnect(), 5000);
        }
      } else if (
        previous.pathname !== pathname ||
        (previous.key !== location.key && previous.search === search && !hash && navigationType !== 'POP')
      ) {
        window.scrollTo(0, 0);
        document.getElementById('main-content').focus({ preventScroll: true });
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      clearTimeout(timeoutId);
    };
  }, [location, navigationType]);

  return null;
}

function AppContent() {
  const [openPolicy, setOpenPolicy] = useState(null);
  const location = useLocation();

  function revealFocusedControl(event) {
    const control = event.target;
    if (control.tabIndex < 0 || !control.matches(':focus-visible') || control.closest('dialog')) return;
    const header = document.querySelector('.site-header').getBoundingClientRect();
    if (control.getBoundingClientRect().top < header.bottom) control.scrollIntoView({ block: 'start' });
  }

  function closePolicy() {
    openPolicy?.trigger.focus({ preventScroll: true });
    setOpenPolicy(null);
  }

  return (
    <div className="site-shell">
      <RouteScroll />
      <a href="#main-content" className="sr-only skip-link">Skip to main content</a>
      <InstitutionalTopBar />
      <SiteHeader />

      <main id="main-content" className="site-main" tabIndex={-1} onFocus={revealFocusedControl}>
        <RouteErrorBoundary locationKey={location.key}>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/departments" element={<ExplorePage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/team" element={<TeamPage />} />
              <Route path="/join" element={<JoinPage />} />
              <Route path="*" element={<NotFoundView />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>

      <SiteFooter
        onOpenPrivacy={event => setOpenPolicy({ type: 'privacy', trigger: event.currentTarget })}
        onOpenTerms={event => setOpenPolicy({ type: 'terms', trigger: event.currentTarget })}
      />
      <Suspense fallback={null}>
        {openPolicy?.type === 'privacy' && <PrivacyModal isOpen onClose={closePolicy} />}
        {openPolicy?.type === 'terms' && <TermsModal isOpen onClose={closePolicy} />}
      </Suspense>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <BrowserRouter>
          <SmoothScroll>
            <AppContent />
          </SmoothScroll>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
