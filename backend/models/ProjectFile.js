const { Schema, model } = require('mongoose');

const projectFileSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    originalName: { type: String, required: true, trim: true },
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

projectFileSchema.set('toJSON', { versionKey: false });

module.exports = model('ProjectFile', projectFileSchema);
