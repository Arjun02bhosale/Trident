const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Meeting = require('../models/Meeting');
const Organisation = require('../models/Organisation');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const PROJECT_SUMMARY = 'name organisation assignedUsers';

/** Attaches `projects` (the projects each user can access) to plain user objects. */
async function withProjects(users) {
  const ids = users.map((u) => u._id);
  const projects = await Project.find({ assignedUsers: { $in: ids } })
    .select(PROJECT_SUMMARY)
    .populate('organisation', 'name slug order')
    .sort({ name: 1 });

  return users.map((u) => {
    const json = u.toJSON();
    json.projects = projects
      .filter((p) => p.assignedUsers.some((id) => id.equals(u._id)))
      .map((p) => ({ _id: p._id, name: p.name, organisation: p.organisation }));
    return json;
  });
}

async function loadUser(id) {
  const user = await User.findById(id).populate('organisations', 'name slug order');
  if (!user) throw new ApiError(404, 'User not found');
  const [json] = await withProjects([user]);
  return json;
}

async function assertOrganisationsExist(orgIds) {
  if (!orgIds?.length) return;
  const count = await Organisation.countDocuments({ _id: { $in: orgIds } });
  if (count !== new Set(orgIds).size) throw new ApiError(400, 'One or more organisations do not exist');
}

/**
 * Makes the user's project access exactly `projectIds`, and adds the
 * organisations of those projects to the user's organisations.
 */
async function syncProjectAccess(userId, projectIds) {
  const found = await Project.find({ _id: { $in: projectIds } }).select('organisation');
  if (found.length !== new Set(projectIds).size) throw new ApiError(400, 'One or more projects do not exist');

  await Project.updateMany(
    { assignedUsers: userId, _id: { $nin: projectIds } },
    { $pull: { assignedUsers: userId } }
  );
  if (projectIds.length) {
    await Project.updateMany({ _id: { $in: projectIds } }, { $addToSet: { assignedUsers: userId } });
    await User.updateOne(
      { _id: userId },
      { $addToSet: { organisations: { $each: found.map((p) => p.organisation) } } }
    );
  }
  // Clear task assignments on projects the user lost access to.
  await Task.updateMany({ assignee: userId, project: { $nin: projectIds } }, { $set: { assignee: null } });
}

const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().populate('organisations', 'name slug order').sort({ role: 1, name: 1 });
  res.json({ users: await withProjects(users) });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, organisations, projectIds } = req.body;

  if (await User.exists({ email })) throw new ApiError(409, 'A user with this email already exists');
  await assertOrganisationsExist(organisations);

  const user = await User.create({
    name,
    email,
    role,
    organisations,
    passwordHash: await User.hashPassword(password),
  });

  if (projectIds) await syncProjectAccess(user._id, projectIds);
  res.status(201).json({ user: await loadUser(user._id) });
});

const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid user id');

  const user = await User.findById(id);
  if (!user) throw new ApiError(404, 'User not found');

  const { name, email, password, role, organisations, projectIds } = req.body;
  const isSelf = user._id.equals(req.user._id);

  if (isSelf && role && role !== 'admin') throw new ApiError(400, 'You cannot remove your own admin role');
  if (email && email !== user.email && (await User.exists({ email }))) {
    throw new ApiError(409, 'A user with this email already exists');
  }
  await assertOrganisationsExist(organisations);

  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (role !== undefined) user.role = role;
  if (organisations !== undefined) user.organisations = organisations;
  if (password) user.passwordHash = await User.hashPassword(password);
  await user.save();

  if (projectIds) await syncProjectAccess(user._id, projectIds);
  res.json({ user: await loadUser(user._id) });
});

const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid user id');
  if (req.user._id.equals(id)) throw new ApiError(400, 'You cannot delete your own account');

  const user = await User.findByIdAndDelete(id);
  if (!user) throw new ApiError(404, 'User not found');

  await Promise.all([
    Project.updateMany({ assignedUsers: user._id }, { $pull: { assignedUsers: user._id } }),
    Task.updateMany({ assignee: user._id }, { $set: { assignee: null } }),
    Meeting.updateMany({ attendees: user._id }, { $pull: { attendees: user._id } }),
  ]);

  res.json({ message: 'User deleted', id });
});

module.exports = { listUsers, createUser, updateUser, deleteUser };
