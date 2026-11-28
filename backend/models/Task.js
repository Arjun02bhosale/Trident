const { Schema, model } = require('mongoose');

const TASK_STATUSES = ['To Do', 'In Progress', 'Pending', 'Completed'];

const taskSchema = new Schema(
  {
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, default: '', maxlength: 5000 },
    status: { type: String, enum: TASK_STATUSES, default: 'To Do' },
    assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    dueDate: { type: Date, default: null },
    // Fractional position inside a Kanban column so a drop needs a single PATCH.
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

taskSchema.set('toJSON', { versionKey: false });

module.exports = model('Task', taskSchema);
module.exports.TASK_STATUSES = TASK_STATUSES;
