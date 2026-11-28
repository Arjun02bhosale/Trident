const mongoose = require('mongoose');
const Project = require('../models/Project');
const Organisation = require('../models/Organisation');
const User = require('../models/User');
const Task = require('../models/Task');
const ProjectFile = require('../models/ProjectFile');
const Meeting = require('../models/Meeting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { deleteRawAsset } = require('../config/cloudinary');

const MEMBER_FIELDS = 'name email role';

function populateProject(query) {
  return query
    .populate('organisation', 'name slug order')
    .populate('assignedUsers', MEMBER_FIELDS)
    .populate('createdBy', 'name email');
}

/** { [projectId]: { total, completed, byStatus } } for the given project ids. */
async function taskStatsFor(projectIds) {
  const rows = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const stats = {};
  for (const { _id, count } of rows) {
    const key = String(_id.project);
    stats[key] ??= { total: 0, completed: 0, byStatus: {} };
    stats[key].total += count;
    stats[key].byStatus[_id.status] = count;
    if (_id.status === 'Completed') stats[key].completed += count;
  }
  return stats;
}

async function addUsersToOrganisation(userIds, organisationId) {
  if (!userIds.length) return;
  await User.updateMany({ _id: { $in: userIds } }, { $addToSet: { organisations: organisationId } });
}

async function assertUsersExist(userIds) {
  const unique = [...new Set(userIds.map(String))];
  const count = await User.countDocuments({ _id: { $in: unique } });
  if (count !== unique.length) throw new ApiError(400, 'One or more users do not exist');
  return unique;
}

const listProjects = asyncHandler(async (req, res) => {
  const filter = {};
  const { organisation } = req.validatedQuery || {};
  if (organisation) filter.organisation = organisation;
  if (req.user.role !== 'admin') filter.assignedUsers = req.user._id;

  const projects = await populateProject(Project.find(filter)).sort({ updatedAt: -1 });
  const stats = await taskStatsFor(projects.map((p) => p._id));

  res.json({
    projects: projects.map((p) => ({
      ...p.toJSON(),
      taskStats: stats[String(p._id)] || { total: 0, completed: 0, byStatus: {} },
    })),
  });
});

const createProject = asyncHandler(async (req, res) => {
  const { name, description, clientName, organisation, assignedUserIds = [] } = req.body;

  if (!(await Organisation.exists({ _id: organisation }))) throw new ApiError(400, 'Organisation does not exist');
  const members = await assertUsersExist(assignedUserIds);

  const project = await Project.create({
    name,
    description,
    clientName,
    organisation,
    createdBy: req.user._id,
    assignedUsers: members,
  });
  await addUsersToOrganisation(members, organisation);

  res.status(201).json({ project: await populateProject(Project.findById(project._id)) });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await populateProject(Project.findById(req.project._id));
  const [stats, fileCount, upcomingMeetings] = await Promise.all([
    taskStatsFor([project._id]),
    ProjectFile.countDocuments({ project: project._id }),
    Meeting.countDocuments({ project: project._id, endTime: { $gte: new Date() } }),
  ]);

  res.json({
    project: {
      ...project.toJSON(),
      taskStats: stats[String(project._id)] || { total: 0, completed: 0, byStatus: {} },
      fileCount,
      upcomingMeetings,
    },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const updates = req.body;
  const project = req.project;

  if (updates.organisation && req.user.role !== 'admin') {
    throw new ApiError(403, 'Only admins can move a project to another organisation');
  }
  if (updates.organisation && !(await Organisation.exists({ _id: updates.organisation }))) {
    throw new ApiError(400, 'Organisation does not exist');
  }

  Object.assign(project, updates);
  await project.save();
  if (updates.organisation) await addUsersToOrganisation(project.assignedUsers, updates.organisation);

  res.json({ project: await populateProject(Project.findById(project._id)) });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = req.project;
  const files = await ProjectFile.find({ project: project._id });

  // Remove PDFs from Cloudinary; don't block deletion if one asset is already gone.
  await Promise.allSettled(files.map((f) => deleteRawAsset(f.publicId)));
  await Promise.all([
    Task.deleteMany({ project: project._id }),
    Meeting.deleteMany({ project: project._id }),
    ProjectFile.deleteMany({ project: project._id }),
  ]);
  await project.deleteOne();

  res.json({ message: 'Project deleted', id: project._id });
});

const assignUsers = asyncHandler(async (req, res) => {
  const members = await assertUsersExist(req.body.userIds);
  await Project.updateOne({ _id: req.project._id }, { $addToSet: { assignedUsers: { $each: members } } });
  await addUsersToOrganisation(members, req.project.organisation);

  res.json({ project: await populateProject(Project.findById(req.project._id)) });
});

const unassignUser = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) throw new ApiError(400, 'Invalid user id');

  await Project.updateOne({ _id: req.project._id }, { $pull: { assignedUsers: userId } });
  await Task.updateMany({ project: req.project._id, assignee: userId }, { $set: { assignee: null } });

  res.json({ project: await populateProject(Project.findById(req.project._id)) });
});

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
  assignUsers,
  unassignUser,
};
