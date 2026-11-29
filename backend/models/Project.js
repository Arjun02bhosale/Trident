const { Schema, model } = require('mongoose');

const projectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 5000 },
    clientName: { type: String, required: true, trim: true, maxlength: 120 },
    organisation: { type: Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    // Project members. Every member also holds a membership in the project's organisation.
    assignedUsers: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    // Members with the project-level "admin" role (a subset of assignedUsers). They can manage
    // members and the checklist. Organisation admins always act as project admins.
    managers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    // Key of the checklist template the project was created from (e.g. "website", "erp").
    projectType: { type: String, default: null, trim: true, maxlength: 60 },
  },
  // timestamps: createdAt is set automatically and is immutable; updatedAt tracks activity.
  { timestamps: true }
);

projectSchema.methods.hasMember = function hasMember(userId) {
  // Works whether assignedUsers holds ObjectIds or populated user documents.
  return this.assignedUsers.some((u) => String(u?._id ?? u) === String(userId));
};

projectSchema.methods.isManager = function isManager(userId) {
  return (this.managers || []).some((u) => String(u?._id ?? u) === String(userId));
};

projectSchema.set('toJSON', { versionKey: false });

module.exports = model('Project', projectSchema);
