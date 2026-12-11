import { randomBytes } from 'node:crypto';
import { hasPermission } from '../constants/permissions.js';
import { Administrator } from '../models/administrator.js';
import { AdministratorGovernance, GOVERNANCE_ID } from '../models/administrator-governance.js';
import { AUDIT_ACTIONS } from '../models/audit-log.js';
import { TeamMember } from '../models/team.js';
import { ApiError } from '../utils/api-response.js';
import { adminTransaction } from './admin-transaction.js';
import { recordAudit } from './audit.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { revokeAllSessions } from './sessions.js';

const sameId = (a, b) => String(a) === String(b);

export function publicAdministrator(account, ownerId) {
  return {
    id: String(account._id),
    fullName: account.fullName,
    email: account.email,
    role: account.role,
    status: account.status,
    mustChangePassword: account.mustChangePassword,
    teamMember: account.teamMember ?? null,
    institutionalOwner: sameId(account._id, ownerId),
    lastLoginAt: account.lastLoginAt,
    passwordChangedAt: account.passwordChangedAt,
    createdBy: account.createdBy,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    deactivatedAt: account.deactivatedAt,
    deactivatedBy: account.deactivatedBy,
  };
}

export async function getOwnerId() {
  const governance = await AdministratorGovernance.findById(GOVERNANCE_ID).select('owner').lean();
  return governance?.owner ?? null;
}

export async function bootstrapAdministrator(details, requestId) {
  const passwordHash = await hashPassword(details.password);
  try {
    return await adminTransaction(async session => {
      if (await Administrator.exists({ bootstrap: true }).session(session)) {
        throw new ApiError(409, 'BOOTSTRAP_ALREADY_COMPLETE', 'The initial Super Admin has already been provisioned.');
      }
      const account = new Administrator({
        fullName: details.fullName, email: details.email, passwordHash, role: 'SUPER_ADMIN', bootstrap: true,
        mustChangePassword: false, passwordChangedAt: new Date(),
      });
      await account.save({ session });
      await new AdministratorGovernance({ _id: GOVERNANCE_ID, owner: account._id }).save({ session });
      await recordAudit({ action: AUDIT_ACTIONS.ADMIN_CREATE, targetId: account._id, summary: { bootstrap: true, afterRole: 'SUPER_ADMIN' }, requestId }, session);
      return publicAdministrator(account, account._id);
    });
  } catch (error) {
    if (error.code === 11000 && (error.keyPattern?.bootstrap || error.keyPattern?._id)) {
      throw new ApiError(409, 'BOOTSTRAP_ALREADY_COMPLETE', 'The initial Super Admin has already been provisioned.');
    }
    throw error;
  }
}

function administrativeChange(auth, permission, operation) {
  return adminTransaction(async session => {
    // Serialize role, status and ownership mutations on the single governance document.
    const governance = await AdministratorGovernance.findOneAndUpdate({ _id: GOVERNANCE_ID }, { $inc: { revision: 1 } },
      { session, returnDocument: 'after' });
    if (!governance) throw new ApiError(409, 'OWNERSHIP_UNAVAILABLE', 'Institutional ownership is not provisioned.');
    const ownerExists = await Administrator.exists({ _id: governance.owner, status: 'active', role: 'SUPER_ADMIN' }).session(session);
    if (!ownerExists) throw new ApiError(409, 'OWNERSHIP_UNAVAILABLE', 'An active institutional owner is required.');
    const actor = await Administrator.findOne({ _id: auth.account._id, status: 'active', authVersion: auth.account.authVersion })
      .session(session);
    if (!actor || actor.mustChangePassword || !hasPermission(actor.role, permission)) {
      throw new ApiError(403, 'FORBIDDEN', 'You do not have permission for this operation.');
    }
    return operation({ session, governance, actor });
  });
}

export async function listAdministrators({ limit, cursor }) {
  const owner = await getOwnerId();
  const accounts = await Administrator.find(cursor ? { _id: { $gt: cursor } } : {}).sort({ _id: 1 }).limit(limit + 1).lean();
  const items = accounts.slice(0, limit).map(account => publicAdministrator(account, owner));
  return { items, pagination: { nextCursor: accounts.length > limit ? items.at(-1).id : null } };
}

async function getAdministrator(id, session = null) {
  const account = await Administrator.findById(id).session(session);
  if (!account) throw new ApiError(404, 'ADMIN_NOT_FOUND', 'Administrator not found.');
  return account;
}

export async function readAdministrator(id) {
  return publicAdministrator(await getAdministrator(id), await getOwnerId());
}

export async function createAdministrator(details, auth, requestId) {
  const temporaryPassword = randomBytes(24).toString('base64url');
  const passwordHash = await hashPassword(temporaryPassword);
  return administrativeChange(auth, 'admins:manage', async ({ session, governance, actor }) => {
    if (details.teamMember && !(await TeamMember.exists({ _id: details.teamMember, deletedAt: null }).session(session))) {
      throw new ApiError(404, 'TEAM_MEMBER_NOT_FOUND', 'Team member not found.');
    }
    const account = new Administrator({ ...details, passwordHash, createdBy: actor._id, mustChangePassword: true });
    await account.save({ session });
    await recordAudit({ action: AUDIT_ACTIONS.ADMIN_CREATE, actor: actor._id, targetId: account._id, summary: { afterRole: account.role }, requestId }, session);
    return { administrator: publicAdministrator(account, governance.owner), temporaryPassword };
  });
}

function assertChangeIsAllowed(account, actor, governance) {
  if (sameId(account._id, governance.owner)) {
    throw new ApiError(409, 'OWNERSHIP_PROTECTED', 'Transfer institutional ownership before changing this account.');
  }
  if (sameId(account._id, actor._id)) throw new ApiError(403, 'SELF_CHANGE_FORBIDDEN', 'An administrator cannot change their own role or status.');
  if (account.status === 'deactivated') throw new ApiError(409, 'ACCOUNT_DEACTIVATED', 'A deactivated administrator cannot be changed.');
}

export function changeAdministratorRole(id, role, auth, requestId) {
  return administrativeChange(auth, 'admins:manage', async ({ session, governance, actor }) => {
    const account = await getAdministrator(id, session);
    assertChangeIsAllowed(account, actor, governance);
    const beforeRole = account.role;
    if (beforeRole === role) return publicAdministrator(account, governance.owner);
    account.role = role;
    await account.save({ session });
    await recordAudit({ action: AUDIT_ACTIONS.ADMIN_ROLE, actor: actor._id, targetId: id, summary: { beforeRole, afterRole: role }, requestId }, session);
    return publicAdministrator(account, governance.owner);
  });
}

export function changeAdministratorStatus(id, status, auth, requestId) {
  return administrativeChange(auth, 'admins:manage', async ({ session, governance, actor }) => {
    const account = await Administrator.findById(id).select('+authVersion').session(session);
    if (!account) throw new ApiError(404, 'ADMIN_NOT_FOUND', 'Administrator not found.');
    assertChangeIsAllowed(account, actor, governance);
    const beforeStatus = account.status;
    if (beforeStatus === status) return publicAdministrator(account, governance.owner);
    account.status = status;
    if (status === 'deactivated') {
      account.deactivatedAt = new Date();
      account.deactivatedBy = actor._id;
    }
    account.authVersion += 1;
    await account.save({ session });
    const sessionCount = await revokeAllSessions(account._id, session);
    await recordAudit({ action: AUDIT_ACTIONS.ADMIN_STATUS, actor: actor._id, targetId: id, summary: { beforeStatus, afterStatus: status, sessionCount }, requestId }, session);
    return publicAdministrator(account, governance.owner);
  });
}

export function revokeAdministratorSessions(id, auth, requestId) {
  return administrativeChange(auth, 'admins:manage', async ({ session, actor }) => {
    const account = await Administrator.findByIdAndUpdate(id, { $inc: { authVersion: 1 } }, { session });
    if (!account) throw new ApiError(404, 'ADMIN_NOT_FOUND', 'Administrator not found.');
    const sessionCount = await revokeAllSessions(id, session);
    await recordAudit({ action: AUDIT_ACTIONS.ADMIN_REVOKE, actor: actor._id, targetId: id, summary: { sessionCount }, requestId }, session);
    return { revoked: sessionCount };
  });
}

export async function transferOwnership(targetId, password, auth, requestId) {
  if (!sameId(auth.account._id, await getOwnerId())) throw new ApiError(403, 'FORBIDDEN', 'Only the current institutional owner can transfer ownership.');
  const confirmation = await Administrator.findOne({ _id: auth.account._id, authVersion: auth.account.authVersion, status: 'active' })
    .select('+passwordHash');
  if (!(await verifyPassword(confirmation?.passwordHash, password))) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Credentials could not be verified.');
  return administrativeChange(auth, 'ownership:transfer', async ({ session, governance, actor }) => {
    if (!sameId(actor._id, governance.owner)) throw new ApiError(403, 'FORBIDDEN', 'Only the current institutional owner can transfer ownership.');
    if (sameId(actor._id, targetId)) throw new ApiError(409, 'OWNERSHIP_UNCHANGED', 'Choose a different administrator.');
    const target = await getAdministrator(targetId, session);
    if (target.role !== 'SUPER_ADMIN' || target.status !== 'active' || target.mustChangePassword) {
      throw new ApiError(409, 'INELIGIBLE_OWNER', 'The recipient must be an active Super Admin with a permanent password.');
    }
    governance.owner = target._id;
    await governance.save({ session });
    await recordAudit({ action: AUDIT_ACTIONS.TRANSFER, actor: actor._id, targetType: 'ownership', targetId, summary: { previousOwner: actor._id }, requestId }, session);
    return { ownerId: String(target._id) };
  });
}
