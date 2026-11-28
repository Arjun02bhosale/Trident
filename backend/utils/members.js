const User = require('../models/User');
const Project = require('../models/Project');

/**
 * Returns the subset of `userIds` that can access `project`
 * (users assigned to it, plus any admin). Order is preserved, duplicates removed.
 */
async function filterProjectMembers(project, userIds = []) {
  const unique = [...new Set(userIds.map(String))];
  if (!unique.length) return [];

  const assigned = new Set(project.assignedUsers.map(String));
  const needLookup = unique.filter((id) => !assigned.has(id));
  const admins = needLookup.length
    ? new Set((await User.find({ _id: { $in: needLookup }, role: 'admin' }).select('_id')).map((u) => String(u._id)))
    : new Set();

  return unique.filter((id) => assigned.has(id) || admins.has(id));
}

async function isProjectMember(project, userId) {
  if (!userId) return true;
  const [ok] = await filterProjectMembers(project, [userId]);
  return Boolean(ok);
}

/** Bumps project.updatedAt so "recently active" sorting reflects task/file/meeting changes. */
function touchProject(projectId) {
  return Project.updateOne({ _id: projectId }, { $set: { updatedAt: new Date() } }, { timestamps: false });
}

module.exports = { filterProjectMembers, isProjectMember, touchProject };
