const { Schema, model } = require('mongoose');

const organisationSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

organisationSchema.set('toJSON', {
  versionKey: false,
});

module.exports = model('Organisation', organisationSchema);
