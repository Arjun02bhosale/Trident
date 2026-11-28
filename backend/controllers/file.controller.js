const mongoose = require('mongoose');
const ProjectFile = require('../models/ProjectFile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isCloudinaryConfigured, uploadPdfBuffer, deleteRawAsset } = require('../config/cloudinary');
const { touchProject } = require('../utils/members');

const PDF_MAGIC = Buffer.from('%PDF');

function safeBaseName(originalName) {
  return (
    originalName
      .replace(/\.pdf$/i, '')
      .normalize('NFKD')
      .replace(/[^\w.-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'document'
  );
}

const listFiles = asyncHandler(async (req, res) => {
  const files = await ProjectFile.find({ project: req.project._id })
    .populate('uploadedBy', 'name email')
    .sort({ createdAt: -1 });
  res.json({ files });
});

const uploadFiles = asyncHandler(async (req, res) => {
  if (!isCloudinaryConfigured) {
    throw new ApiError(503, 'File storage is not configured on the server. Set the CLOUDINARY_* variables.');
  }
  const incoming = req.files || [];
  if (!incoming.length) throw new ApiError(400, 'Choose at least one PDF to upload');

  // Check content, not just the declared mimetype.
  const fake = incoming.find((f) => !f.buffer.subarray(0, 4).equals(PDF_MAGIC));
  if (fake) throw new ApiError(400, `"${fake.originalname}" is not a valid PDF file`);

  const folder = `pm-app/projects/${req.project._id}`;
  const created = [];
  for (const file of incoming) {
    const publicId = `${Date.now()}-${safeBaseName(file.originalname)}.pdf`;
    let result;
    try {
      result = await uploadPdfBuffer(file.buffer, { folder, publicId });
    } catch (err) {
      // Surface Cloudinary's reason (bad cloud name/key, quota…) instead of a generic 500.
      console.error(`[files] Cloudinary upload failed for "${file.originalname}":`, err.http_code, err.message);
      throw new ApiError(
        502,
        `File storage rejected the upload${err.http_code ? ` (${err.http_code})` : ''}: ${err.message || 'unknown error'}. ` +
          'Check the CLOUDINARY_* settings on the server.'
      );
    }
    created.push(
      await ProjectFile.create({
        project: req.project._id,
        originalName: file.originalname,
        url: result.secure_url,
        publicId: result.public_id,
        size: file.size,
        uploadedBy: req.user._id,
      })
    );
  }

  await touchProject(req.project._id);
  const files = await ProjectFile.find({ _id: { $in: created.map((f) => f._id) } })
    .populate('uploadedBy', 'name email')
    .sort({ createdAt: -1 });
  res.status(201).json({ files });
});

const deleteFile = asyncHandler(async (req, res) => {
  const { fileId } = req.params;
  if (!mongoose.isValidObjectId(fileId)) throw new ApiError(400, 'Invalid file id');

  const file = await ProjectFile.findOne({ _id: fileId, project: req.project._id });
  if (!file) throw new ApiError(404, 'File not found');

  try {
    await deleteRawAsset(file.publicId);
  } catch (err) {
    console.warn(`[files] Could not delete Cloudinary asset ${file.publicId}:`, err.message);
  }
  await file.deleteOne();
  await touchProject(req.project._id);
  res.json({ message: 'File deleted', id: file._id });
});

module.exports = { listFiles, uploadFiles, deleteFile };
