const { Schema, model } = require('mongoose');

const INVITATION_STATUSES = ['pending', 'accepted', 'revoked'];

/**
 * An emailed invitation to join an organisation (and optionally some of its projects).
 * Only a SHA-256 hash of the token is stored; the raw token exists only in the email link.
 * "Expired" is derived from expiresAt so it never needs a background job.
 */
const invitationSchema = new Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    organisation: { type: Schema.Types.ObjectId, ref: 'Organisation', required: true, index: true },
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    projects: [{ type: Schema.Types.ObjectId, ref: 'Project' }],
    tokenHash: { type: String, required: true, unique: true, select: false },
    status: { type: String, enum: INVITATION_STATUSES, default: 'pending' },
    expiresAt: { type: Date, required: true },
    invitedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    acceptedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    acceptedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: null },
    sendCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

invitationSchema.virtual('effectiveStatus').get(function effectiveStatus() {
  if (this.status === 'pending' && this.expiresAt <= new Date()) return 'expired';
  return this.status;
});

invitationSchema.set('toJSON', {
  versionKey: false,
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.tokenHash;
    delete ret.id;
    return ret;
  },
});

module.exports = model('Invitation', invitationSchema);
module.exports.INVITATION_STATUSES = INVITATION_STATUSES;
