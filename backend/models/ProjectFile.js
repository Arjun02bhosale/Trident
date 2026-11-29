const { Schema, model } = require('mongoose');

const projectFileSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    originalName: { type: String, required: true, trim: true },
    // Public delivery URL. Only set for legacy files uploaded before access-controlled storage;
    // newer files are only reachable through GET /projects/:id/files/:fileId/download.
    url: { type: String, default: '' },
    publicId: { type: String, required: true },
    size: { type: Number, required: true },
    mimeType: { type: String, default: 'application/pdf' },
    extension: { type: String, default: 'pdf', lowercase: true },
    // Where the bytes live: 'cloudinary' (default) or 'local' (development only).
    storage: { type: String, enum: ['cloudinary', 'local'], default: 'cloudinary' },
    // Cloudinary delivery type: 'upload' (legacy, public) or 'authenticated' (signed URLs only).
    deliveryType: { type: String, enum: ['upload', 'authenticated'], default: 'upload' },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

projectFileSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => {
    // Never hand out storage locations of access-controlled files.
    if (ret.deliveryType === 'authenticated' || ret.storage === 'local') delete ret.url;
    delete ret.publicId;
    return ret;
  },
});

module.exports = model('ProjectFile', projectFileSchema);
