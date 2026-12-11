import { requireAuth, requirePermission, requireTrustedOrigin } from '../../middleware/authentication.js';
import { validateBody } from '../../validators/auth.js';

export function createAdminGuards(browserAuth, origins) {
  const auth = requireAuth(browserAuth);
  const csrf = [requireTrustedOrigin(origins), browserAuth.requireSessionCsrf];

  return {
    read: (permission) => [auth, requirePermission(permission)],
    mutate: (permission, schema) => [
      auth,
      ...csrf,
      requirePermission(permission),
      ...(schema ? [validateBody(schema)] : []),
    ],
  };
}
