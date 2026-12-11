import { useEffect, useRef, useState } from 'react';
import { ExternalLink, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useCurrentAdmin, useLogout } from '../../hooks/useAuth.js';
import { isMockMode, PUBLIC_SITE_URL } from '../../lib/env.js';
import { can } from '../../lib/permissions.js';
import { Badge, Button } from '../ui/Primitives.jsx';
import { ADMIN_NAV_GROUPS } from './navigation.js';

const SIDEBAR_PREF_KEY = 'bbs-admin-sidebar-collapsed';

function SidebarContent({ collapsed, permissions, onNavigate }) {
  return (
    <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {ADMIN_NAV_GROUPS.map(group => {
        const visibleItems = group.items.filter(item => can(permissions, item.permission));
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.id}>
            {!collapsed && (
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {visibleItems.map(item => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.exact}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-navy text-white dark:bg-gold dark:text-navy'
                            : 'text-muted hover:bg-raised hover:text-ink'
                        }`
                      }
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon size={17} className="shrink-0" aria-hidden="true" />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!collapsed && item.badge && (
                        <span className="rounded bg-raised px-1.5 py-0.5 text-[10px] font-medium text-muted">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

export default function AdminLayout() {
  const { data } = useCurrentAdmin();
  const logoutMutation = useLogout();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const mobileDialogRef = useRef(null);

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_PREF_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_PREF_KEY, String(collapsed));
    } catch {
      // Ignore
    }
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;
    if (mobileOpen && !dialog.open) dialog.showModal();
    if (!mobileOpen && dialog.open) dialog.close();
  }, [mobileOpen]);

  const admin = data?.administrator;
  const permissions = data?.permissions ?? [];

  const handleLogout = async () => {
    await logoutMutation.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-gold focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-navy">
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className={`hidden shrink-0 flex-col border-r border-border bg-surface lg:flex ${collapsed ? 'w-16' : 'w-64'}`}>
        <div className="flex h-14 items-center justify-between border-b border-border px-3">
          {!collapsed && (
            <Link to="/" className="font-display text-lg font-semibold text-ink">
              BBSCC <span className="text-muted">CMS</span>
            </Link>
          )}
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed(v => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-ink"
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>
        <SidebarContent collapsed={collapsed} permissions={permissions} />
      </aside>

      {/* Mobile Drawer */}
      <dialog
        ref={mobileDialogRef}
        aria-label="Admin navigation drawer"
        onCancel={(e) => { e.preventDefault(); setMobileOpen(false); }}
        className="m-0 h-full max-h-none w-72 max-w-[85vw] border-r border-border bg-surface p-0 text-ink backdrop:bg-black/50"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-14 items-center justify-between border-b border-border px-4">
            <span className="font-display text-lg font-semibold">BBSCC CMS</span>
            <button type="button" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="p-1.5 text-muted hover:text-ink">
              <X size={18} />
            </button>
          </div>
          <SidebarContent collapsed={false} permissions={permissions} onNavigate={() => setMobileOpen(false)} />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        {isMockMode && (
          <div className="border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-xs font-medium text-amber-950 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-100">
            Development Mock Mode active — sample data and mock authentication only.
          </div>
        )}

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-ink lg:hidden"
            >
              <Menu size={18} />
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-xs font-medium text-muted">{admin?.fullName}</span>
              {admin?.role && <Badge tone="info">{admin.role}</Badge>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={PUBLIC_SITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink hover:bg-raised"
            >
              <ExternalLink size={14} aria-hidden="true" />
              <span className="hidden sm:inline">View Website</span>
            </a>

            <button
              type="button"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-raised"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <Button variant="secondary" size="sm" onClick={handleLogout} disabled={logoutMutation.isPending}>
              <LogOut size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        <main id="admin-main" className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
