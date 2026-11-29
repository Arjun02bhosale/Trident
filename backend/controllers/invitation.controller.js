const crypto = require('node:crypto');
const mongoose = require('mongoose');
const env = require('../config/env');
const Invitation = require('../models/Invitation');
const Membership = require('../models/Membership');
const Project = require('../models/Project');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');
const { syncUserLegacyFields } = require('../utils/access');
const { sendEmail, invitationEmail } = require('../utils/email');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const newToken = () => crypto.randomBytes(32).toString('base64url');
const expiryDate = () => new Date(Date.now() + env.inviteExpiryDays * 24 * 60 * 60 * 1000);
const acceptUrlFor = (token) => `${env.appUrl}/invite/${token}`;

const populateInvitation = (query) =>
  query
    .populate('organisation', 'name slug theme')
    .populate('invitedBy', 'name email')
    .populate('projects', 'name');

/** Emails the invitation. Returns { emailSent, acceptUrl? } — the link is only returned when the email didn't go out. */
async function deliver(invitation, token, inviter) {
  const organisation = invitation.organisation?.name ? invitation.organisation : await invitation.populate('organisation', 'name theme').then((i) => i.organisation);
  const acceptUrl = acceptUrlFor(token);
  const message = invitationEmail({
    organisationName: organisation.name,
    inviterName: inviter?.name,
    role: invitation.role,
    acceptUrl,
    expiresAt: invitation.expiresAt,
    accentHsl: organisation.theme?.primary,
  });
  const result = await sendEmail({ to: invitation.email, ...message });
  await Invitation.updateOne(
    { _id: invitation._id },
    { $set: { lastSentAt: new Date() }, $inc: { sendCount: result.sent ? 1 : 0 } }
  );
  return result.sent ? { emailSent: true } : { emailSent: false, emailError: result.error, acceptUrl };
}

async function findOrgInvitation(req) {
  const { invitationId } = req.params;
  if (!mongoose.isValidObjectId(invitationId)) throw new ApiError(400, 'Invalid invitation id');
  const invitation = await Invitation.findOne({ _id: invitationId, organisation: req.organisation._id });
  if (!invitation) throw new ApiError(404, 'Invitation not found');
  return invitation;
}

// ---------- Admin side: /organisations/:orgId/invitations (requireOrgAdmin) ----------

const listInvitations = asyncHandler(async (req, res) => {
  const invitations = await populateInvitation(Invitation.find({ organisation: req.organisation._id })).sort({
    createdAt: -1,
  });
  res.json({ invitations });
});

const createInvitation = asyncHandler(async (req, res) => {
  const { email, role, projectIds } = req.body;
  const organisation = req.organisation;

  const projects = projectIds.length
    ? await Project.find({ _id: { $in: projectIds }, organisation: organisation._id }).select('_id assignedUsers')
    : [];
  if (projects.length !== new Set(projectIds).size) {
    throw new ApiError(400, 'Every project must belong to this organisation');
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    const membership = await Membership.findOne({ user: existingUser._id, organisation: organisation._id, status: 'active' });
    const missingProjects = projects.filter((p) => !p.hasMember(existingUser._id));
    const upgrade = role === 'admin' && membership?.role !== 'admin';
    if (membership && !missingProjects.length && !upgrade) {
      throw new ApiError(409, `${email} is already a member of ${organisation.name}`);
    }
  }

  const pending = await Invitation.findOne({
    email,
    organisation: organisation._id,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (pending) {
    throw new ApiError(409, `${email} already has a pending invitation. Resend or revoke it instead.`);
  }

  const token = newToken();
  const invitation = await Invitation.create({
    email,
    organisation: organisation._id,
    role,
    projects: projects.map((p) => p._id),
    tokenHash: hashToken(token),
    expiresAt: expiryDate(),
    invitedBy: req.user._id,
  });
  const delivery = await deliver(invitation, token, req.user);
  res.status(201).json({ invitation: await populateInvitation(Invitation.findById(invitation._id)), ...delivery });
});

/** New token + new expiry (the old link stops working), then email again. */
const resendInvitation = asyncHandler(async (req, res) => {
  const invitation = await findOrgInvitation(req);
  if (invitation.status !== 'pending') throw new ApiError(409, `This invitation was already ${invitation.status}`);

  const token = newToken();
  invitation.tokenHash = hashToken(token);
  invitation.expiresAt = expiryDate();
  await invitation.save();
  const delivery = await deliver(invitation, token, req.user);
  res.json({ invitation: await populateInvitation(Invitation.findById(invitation._id)), ...delivery });
});

const revokeInvitation = asyncHandler(async (req, res) => {
  const invitation = await findOrgInvitation(req);
  if (invitation.status !== 'pending') throw new ApiError(409, `This invitation was already ${invitation.status}`);
  invitation.status = 'revoked';
  invitation.revokedAt = new Date();
  await invitation.save();
  res.json({ invitation: await populateInvitation(Invitation.findById(invitation._id)) });
});

// ---------- Invitee side: /invitations/:token ----------

/** Loads an invitation by raw token and explains, with the right status code, why it can't be used. */
async function loadUsable(token) {
  if (!token || token.length < 20 || token.length > 200) throw new ApiError(404, 'This invitation link is not valid');
  const invitation = await populateInvitation(Invitation.findOne({ tokenHash: hashToken(token) }));
  if (!invitation) throw new ApiError(404, 'This invitation link is not valid');
  if (invitation.status === 'accepted') throw new ApiError(409, 'This invitation has already been accepted. Log in to continue.');
  if (invitation.status === 'revoked') throw new ApiError(410, 'This invitation was revoked by an admin');
  if (invitation.expiresAt <= new Date()) throw new ApiError(410, 'This invitation has expired. Ask an admin to send a new one.');
  return invitation;
}

const previewInvitation = asyncHandler(async (req, res) => {
  const invitation = await loadUsable(req.params.token);
  const accountExists = Boolean(await User.exists({ email: invitation.email }));
  res.json({
    invitation: {
      email: invitation.email,
      role: invitation.role,
      organisation: invitation.organisation && {
        name: invitation.organisation.name,
        slug: invitation.organisation.slug,
        theme: invitation.organisation.theme,
      },
      invitedBy: invitation.invitedBy ? { name: invitation.invitedBy.name } : null,
      projects: invitation.projects.map((p) => ({ name: p.name })),
      expiresAt: invitation.expiresAt,
      accountExists,
    },
  });
});

/**
 * Claims the invitation exactly once (atomic pending → accepted), then grants the membership and
 * project access. A second request with the same token finds nothing to claim.
 */
async function applyInvitation(invitation, user) {
  const claimed = await Invitation.findOneAndUpdate(
    { _id: invitation._id, status: 'pending', expiresAt: { $gt: new Date() } },
    { $set: { status: 'accepted', acceptedBy: user._id, acceptedAt: new Date() } },
    { new: true }
  );
  if (!claimed) throw new ApiError(409, 'This invitation can no longer be used');

  const organisationId = invitation.organisation._id;
  const existing = await Membership.findOne({ user: user._id, organisation: organisationId });
  if (existing) {
    // Upgrade user → admin when invited as admin; never downgrade an existing admin.
    if (invitation.role === 'admin') existing.role = 'admin';
    existing.status = 'active';
    await existing.save();
  } else {
    await Membership.create({
      user: user._id,
      organisation: organisationId,
      role: invitation.role,
      status: 'active',
      addedBy: invitation.invitedBy?._id || null,
    });
  }

  const projectIds = invitation.projects.map((p) => p._id);
  if (projectIds.length) {
    // Only projects that are still in this organisation.
    await Project.updateMany(
      { _id: { $in: projectIds }, organisation: organisationId },
      { $addToSet: { assignedUsers: user._id } }
    );
  }
  await syncUserLegacyFields(user._id);
}

/** Existing account: must be logged in as the invited email address. */
const acceptInvitation = asyncHandler(async (req, res) => {
  const invitation = await loadUsable(req.params.token);
  if (req.user.email !== invitation.email) {
    throw new ApiError(403, `This invitation is for ${invitation.email}. Log in with that account to accept it.`);
  }
  await applyInvitation(invitation, req.user);
  const user = await User.findById(req.user._id).populate('organisations', 'name slug order theme');
  res.json({ user, organisation: { _id: invitation.organisation._id, slug: invitation.organisation.slug } });
});

/** New account: registers with the invited email (taken from the invitation, never from the request). */
const registerAndAccept = asyncHandler(async (req, res) => {
  const invitation = await loadUsable(req.params.token);
  if (await User.exists({ email: invitation.email })) {
    throw new ApiError(409, 'An account with this email already exists. Log in to accept the invitation.');
  }
  const user = await User.create({
    name: req.body.name,
    email: invitation.email,
    passwordHash: await User.hashPassword(req.body.password),
    role: 'user',
    organisations: [],
  });
  try {
    await applyInvitation(invitation, user);
  } catch (err) {
    await User.deleteOne({ _id: user._id }); // don't leave an orphan account behind
    throw err;
  }
  const fresh = await User.findById(user._id).populate('organisations', 'name slug order theme');
  res.status(201).json({ token: signToken(fresh), user: fresh });
});

module.exports = {
  listInvitations,
  createInvitation,
  resendInvitation,
  revokeInvitation,
  previewInvitation,
  acceptInvitation,
  registerAndAccept,
  hashToken,
};
