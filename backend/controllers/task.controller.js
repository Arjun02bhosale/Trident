const mongoose = require('mongoose');
const Task = require('../models/Task');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isProjectMember, touchProject } = require('../utils/members');

const populateTask = (query) => query.populate('assignee', 'name email role');

async function findTask(req) {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) throw new ApiError(400, 'Invalid task id');
  const task = await Task.findOne({ _id: taskId, project: req.project._id });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
}

async function assertAssignee(project, assignee) {
  if (assignee && !(await isProjectMember(project, assignee))) {
    throw new ApiError(400, 'The assignee must be a user with access to this project');
  }
}

const listTasks = asyncHandler(async (req, res) => {
  const tasks = await populateTask(Task.find({ project: req.project._id })).sort({ order: 1, createdAt: 1 });
  res.json({ tasks });
});

const createTask = asyncHandler(async (req, res) => {
  const data = req.body;
  await assertAssignee(req.project, data.assignee);

  if (data.order === undefined) {
    // Append to the bottom of the target column.
    const last = await Task.findOne({ project: req.project._id, status: data.status }).sort({ order: -1 });
    data.order = last ? last.order + 1 : 0;
  }

  const task = await Task.create({ ...data, project: req.project._id });
  await touchProject(req.project._id);
  res.status(201).json({ task: await populateTask(Task.findById(task._id)) });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await findTask(req);
  const data = req.body;
  if (data.assignee !== undefined) await assertAssignee(req.project, data.assignee);

  Object.assign(task, data);
  await task.save();
  await touchProject(req.project._id);
  res.json({ task: await populateTask(Task.findById(task._id)) });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await findTask(req);
  await task.deleteOne();
  await touchProject(req.project._id);
  res.json({ message: 'Task deleted', id: task._id });
});

module.exports = { listTasks, createTask, updateTask, deleteTask };
