import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingSkeleton, PermissionDeniedState } from '../../components/feedback/Feedback.jsx';
import { useCurrentAdmin } from '../../hooks/useAuth.js';
import { can } from '../../lib/permissions.js';

export function getSafeReturnPath(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  return raw;
}

export function RequireAuth() {
  const location = useLocation();
  const { data, isLoading, isError } = useCurrentAdmin();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <LoadingSkeleton lines={4} />
      </div>
    );
  }

  if (isError || !data?.administrator) {
    const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?returnTo=${returnTo}`} replace />;
  }

  if (data.administrator.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
}

export function RequirePasswordChangeRoute() {
  const { data, isLoading, isError } = useCurrentAdmin();
  if (isLoading) {
    return (
      <div className="mx-auto max-w-md p-8">
        <LoadingSkeleton lines={4} />
      </div>
    );
  }
  if (isError || !data?.administrator) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export function GuestOnlyRoute() {
  const [params] = [new URLSearchParams(useLocation().search)];
  const { data, isLoading } = useCurrentAdmin();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md p-8">
        <LoadingSkeleton lines={3} />
      </div>
    );
  }

  if (data?.administrator) {
    if (data.administrator.mustChangePassword) return <Navigate to="/change-password" replace />;
    return <Navigate to={getSafeReturnPath(params.get('returnTo'))} replace />;
  }

  return <Outlet />;
}

export function RequirePermission({ permission, children }) {
  const { data } = useCurrentAdmin();
  const permissions = data?.permissions ?? [];
  if (!can(permissions, permission)) {
    return <PermissionDeniedState requiredPermission={permission} />;
  }
  return children ?? <Outlet />;
}
