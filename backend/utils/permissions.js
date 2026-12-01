const ApiError = require('./ApiError');

/**
 * Who may edit or delete a task / note / calendar event / meeting:
 * - organisation workspace: its admins (the only people who can reach it);
 * - project: project admins (org admins + project managers), and whoever created the record,
 *   so a member is never locked out of something they just added.
 */
function canManageRecord(req, doc) {
  if (req.scope?.kind !== 'project') return true;
  if (req.projectRole === 'admin') return true;
  const by = doc?.createdBy?._id ?? doc?.createdBy;
  return Boolean(by) && String(by) === String(req.user._id);
}

function assertCanManage(req, doc, label) {
  if (!canManageRecord(req, doc)) {
    throw new ApiError(403, `Only project admins can edit or delete this ${label}`);
  }
}

module.exports = { canManageRecord, assertCanManage };
