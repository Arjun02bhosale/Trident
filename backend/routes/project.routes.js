const { Router } = require('express');
const validate = require('../middleware/validate');
const { verifyToken, requireAdmin, requireProjectAccess } = require('../middleware/auth');
const { uploadPdfs, MAX_FILES_PER_REQUEST } = require('../middleware/upload');
const schemas = require('../utils/schemas');
const projects = require('../controllers/project.controller');
const tasks = require('../controllers/task.controller');
const files = require('../controllers/file.controller');
const meetings = require('../controllers/meeting.controller');

const router = Router();

router.use(verifyToken);

// ---- Projects ----
router.get('/', validate({ query: schemas.projectListQuery }), projects.listProjects);
router.post('/', requireAdmin, validate({ body: schemas.projectCreate }), projects.createProject);
router.get('/:id', requireProjectAccess, projects.getProject);
router.patch('/:id', requireProjectAccess, validate({ body: schemas.projectUpdate }), projects.updateProject);
router.delete('/:id', requireAdmin, requireProjectAccess, projects.deleteProject);

// ---- Access ----
router.post('/:id/assign', requireAdmin, requireProjectAccess, validate({ body: schemas.assign }), projects.assignUsers);
router.delete('/:id/assign/:userId', requireAdmin, requireProjectAccess, projects.unassignUser);

// ---- Tasks ----
router.get('/:id/tasks', requireProjectAccess, tasks.listTasks);
router.post('/:id/tasks', requireProjectAccess, validate({ body: schemas.taskCreate }), tasks.createTask);
router.patch('/:id/tasks/:taskId', requireProjectAccess, validate({ body: schemas.taskUpdate }), tasks.updateTask);
router.delete('/:id/tasks/:taskId', requireProjectAccess, tasks.deleteTask);

// ---- Files (PDF only) ----
router.get('/:id/files', requireProjectAccess, files.listFiles);
router.post('/:id/files', requireProjectAccess, uploadPdfs.array('files', MAX_FILES_PER_REQUEST), files.uploadFiles);
router.delete('/:id/files/:fileId', requireProjectAccess, files.deleteFile);

// ---- Meetings ----
router.get('/:id/meetings', requireProjectAccess, meetings.listMeetings);
router.post('/:id/meetings', requireProjectAccess, validate({ body: schemas.meetingCreate }), meetings.createMeeting);
router.patch(
  '/:id/meetings/:meetingId',
  requireProjectAccess,
  validate({ body: schemas.meetingUpdate }),
  meetings.updateMeeting
);
router.delete('/:id/meetings/:meetingId', requireProjectAccess, meetings.deleteMeeting);

module.exports = router;
