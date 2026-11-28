const mongoose = require('mongoose');
const User = require('../models/User');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyJwt } = require('../utils/token');

/** Requires a valid `Authorization: Bearer <jwt>` header and loads req.user from the DB. */
const verifyToken = asyncHandler(async (req, _res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'Authentication required');

  let payload;
  try {
    payload = verifyJwt(token);
  } catch {
    throw new ApiError(401, 'Your session has expired. Log in again.');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'This account no longer exists');

  req.user = user;
  next();
});

const requireAdmin = (req, _res, next) => {
  if (req.user?.role !== 'admin') return next(new ApiError(403, 'Admin access required'));
  next();
};

/**
 * Loads the project from :id into req.project. Admins always pass;
 * users pass only when they are in project.assignedUsers.
 */
const requireProjectAccess = asyncHandler(async (req, _res, next) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid project id');

  const project = await Project.findById(id);
  if (!project) throw new ApiError(404, 'Project not found');

  if (req.user.role !== 'admin' && !project.hasMember(req.user._id)) {
    throw new ApiError(403, 'You do not have access to this project');
  }

  req.project = project;
  next();
});

module.exports = { verifyToken, requireAdmin, requireProjectAccess };
