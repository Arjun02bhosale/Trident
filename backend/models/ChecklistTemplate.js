const { Schema, model } = require('mongoose');

/**
 * Reusable checklist for a project type. New project types are added as new templates
 * (see utils/checklistTemplates.js for the seeded ones); nothing in the code branches on the key.
 */
const checklistTemplateSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 500 },
    items: [{ type: String, trim: true, maxlength: 200 }],
    // Sectioned checklists (e.g. "Legal", "Security"), created by organisation admins from a
    // spreadsheet: each column heading is a section, the cells below it are that section's items.
    // `items` is kept as the flattened list so older code paths keep working.
    sections: [
      {
        _id: false,
        name: { type: String, trim: true, maxlength: 80 },
        items: [{ type: String, trim: true, maxlength: 200 }],
      },
    ],
    // null = built-in template available to every organisation; otherwise owned by one organisation.
    organisation: { type: Schema.Types.ObjectId, ref: 'Organisation', default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

checklistTemplateSchema.set('toJSON', { versionKey: false });

module.exports = model('ChecklistTemplate', checklistTemplateSchema);
