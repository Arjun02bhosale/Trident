const crypto = require('node:crypto');
const ProjectFile = require('../models/ProjectFile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const storage = require('../utils/storage');
const { inspectFile, decodeOriginalName, INLINE_PREVIEW_MIME } = require('../utils/fileTypes');
const { touchProject } = require('../utils/members');
const { findInScope } = require('../utils/scoped');

function safeBaseName(originalName) {
  return (
    originalName
      .replace(/\.[A-Za-z0-9]{1,10}$/, '')
      .normalize('NFKD')
      .replace(/[^\w.-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'file'
  );
}

const populateFile = (query) => query.populate('uploadedBy', 'name email');

const listFiles = asyncHandler(async (req, res) => {
  const files = await populateFile(ProjectFile.find({ project: req.project._id })).sort({ createdAt: -1 });
  res.json({ files });
});

const uploadFiles = asyncHandler(async (req, res) => {
  const incoming = req.files || [];
  if (!incoming.length) throw new ApiError(400, 'Choose at least one file to upload');

  // Check every file's real content before storing any of them.
  const checked = incoming.map((file) => {
    const originalName = decodeOriginalName(file.originalname).slice(0, 255);
    const result = inspectFile(originalName, file.buffer);
    if (!result.ok) throw new ApiError(400, result.reason);
    return { file, originalName, ...result };
  });

  storage.assertConfigured();

  const folder = `pm-app/projects/${req.project._id}`;
  const created = [];
  for (const { file, originalName, extension, mimeType } of checked) {
    // Random suffix: storage keys can't be guessed, and same-named uploads never collide.
    const publicId = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeBaseName(originalName)}${extension ? `.${extension}` : ''}`;
    const stored = await storage.save(file.buffer, { folder, publicId });
    created.push(
      await ProjectFile.create({
        project: req.project._id,
        originalName,
        size: file.size,
        mimeType,
        extension,
        uploadedBy: req.user._id,
        ...stored,
      })
    );
  }

  await touchProject(req.project._id);
  const files = await populateFile(ProjectFile.find({ _id: { $in: created.map((f) => f._id) } })).sort({
    createdAt: -1,
  });
  res.status(201).json({ files });
});

/**
 * Streams a file to an authorised project member. `?inline=1` asks for in-browser preview, which is
 * only honoured for safe media types; everything else is always sent as an attachment.
 */
const downloadFile = asyncHandler(async (req, res) => {
  req.scope = req.scope || { filter: { project: req.project._id } };
  const file = await findInScope(ProjectFile, req, 'fileId', 'file');
  const stream = await storage.openStream(file);

  const mime = file.mimeType || 'application/octet-stream';
  const inline = req.query.inline === '1' && INLINE_PREVIEW_MIME.has(mime);
  const asciiName = file.originalName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Length', file.size);
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
  );
  // Never let a stored file run script on our origin, even if it is opened directly.
  res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'");
  res.setHeader('Cache-Control', 'private, no-store');

  stream.on('error', (err) => {
    console.error('[files] Stream error:', err.message);
    res.destroy(err);
  });
  stream.pipe(res);
});

const deleteFile = asyncHandler(async (req, res) => {
  req.scope = req.scope || { filter: { project: req.project._id } };
  const file = await findInScope(ProjectFile, req, 'fileId', 'file');

  try {
    await storage.remove(file);
  } catch (err) {
    console.warn(`[files] Could not delete stored asset ${file.publicId}:`, err.message);
  }
  await file.deleteOne();
  await touchProject(req.project._id);
  res.json({ message: 'File deleted', id: file._id });
});

module.exports = { listFiles, uploadFiles, downloadFile, deleteFile };
