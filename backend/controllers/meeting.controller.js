const mongoose = require('mongoose');
const Meeting = require('../models/Meeting');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { filterProjectMembers, touchProject } = require('../utils/members');

const populateMeeting = (query) =>
  query.populate('attendees', 'name email role').populate('createdBy', 'name email');

async function findMeeting(req) {
  const { meetingId } = req.params;
  if (!mongoose.isValidObjectId(meetingId)) throw new ApiError(400, 'Invalid meeting id');
  const meeting = await Meeting.findOne({ _id: meetingId, project: req.project._id });
  if (!meeting) throw new ApiError(404, 'Meeting not found');
  return meeting;
}

async function assertAttendees(project, attendees) {
  const valid = await filterProjectMembers(project, attendees);
  if (valid.length !== new Set(attendees.map(String)).size) {
    throw new ApiError(400, 'Attendees must be users with access to this project');
  }
  return valid;
}

const listMeetings = asyncHandler(async (req, res) => {
  const meetings = await populateMeeting(Meeting.find({ project: req.project._id })).sort({ startTime: 1 });
  res.json({ meetings });
});

const createMeeting = asyncHandler(async (req, res) => {
  const data = req.body;
  data.attendees = await assertAttendees(req.project, data.attendees);

  const meeting = await Meeting.create({ ...data, project: req.project._id, createdBy: req.user._id });
  await touchProject(req.project._id);
  res.status(201).json({ meeting: await populateMeeting(Meeting.findById(meeting._id)) });
});

const updateMeeting = asyncHandler(async (req, res) => {
  const meeting = await findMeeting(req);
  const data = req.body;
  if (data.attendees) data.attendees = await assertAttendees(req.project, data.attendees);

  const startTime = data.startTime ?? meeting.startTime;
  const endTime = data.endTime ?? meeting.endTime;
  if (endTime <= startTime) throw new ApiError(400, 'End time must be after start time');

  Object.assign(meeting, data);
  await meeting.save();
  await touchProject(req.project._id);
  res.json({ meeting: await populateMeeting(Meeting.findById(meeting._id)) });
});

const deleteMeeting = asyncHandler(async (req, res) => {
  const meeting = await findMeeting(req);
  await meeting.deleteOne();
  await touchProject(req.project._id);
  res.json({ message: 'Meeting deleted', id: meeting._id });
});

module.exports = { listMeetings, createMeeting, updateMeeting, deleteMeeting };
