const { Schema, model } = require('mongoose');

const meetingSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 5000 },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    link: { type: String, default: '', trim: true },
    attendees: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

meetingSchema.set('toJSON', { versionKey: false });

module.exports = model('Meeting', meetingSchema);
