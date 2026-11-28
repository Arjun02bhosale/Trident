const { Schema, model } = require('mongoose');

const projectSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 5000 },
    clientName: { type: String, required: true, trim: true, maxlength: 120 },
    organisation: { type: Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedUsers: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
  },
  // timestamps: createdAt is set automatically and is immutable; updatedAt tracks activity.
  { timestamps: true }
);

projectSchema.methods.hasMember = function hasMember(userId) {
  return this.assignedUsers.some((id) => id.equals(userId));
};

projectSchema.set('toJSON', { versionKey: false });

module.exports = model('Project', projectSchema);
