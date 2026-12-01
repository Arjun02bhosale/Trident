/**
 * A "scope" is where a module's records live: a project or an organisation workspace.
 * Its key is the API path prefix, e.g. "projects/<id>" or "organisations/<id>".
 * A bare id is treated as a project id, so older call sites keep working.
 */
export const scopePath = (scopeOrKey) => {
  const key = typeof scopeOrKey === 'string' ? scopeOrKey : scopeOrKey?.key;
  if (!key) return '';
  return key.includes('/') ? `/${key}` : `/projects/${key}`;
};

export const projectScope = (project) => ({
  kind: 'project',
  key: `projects/${project._id}`,
  id: project._id,
  members: project.assignedUsers || [],
  // Project admins (org admins + project managers) can edit anything in the project.
  isAdmin: project.myRole === 'admin',
});

export const organisationScope = (organisation, members = []) => ({
  kind: 'organisation',
  key: `organisations/${organisation._id}`,
  id: organisation._id,
  members,
  // Only organisation admins can open the workspace at all.
  isAdmin: true,
});

/**
 * Whether the signed-in user may edit / delete a record (task, event, meeting, note) in a scope:
 * admins always; members only what they created themselves. Mirrors utils/permissions.js on the API.
 */
export function canManageRecord(scope, record, userId) {
  if (!record) return true; // creating something new
  if (!scope || typeof scope === 'string' || scope.kind === 'organisation' || scope.isAdmin) return true;
  const by = record.createdBy?._id ?? record.createdBy;
  return Boolean(by && userId) && String(by) === String(userId);
}
