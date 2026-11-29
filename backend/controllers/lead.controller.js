const Lead = require('../models/Lead');
const LeadActivity = require('../models/LeadActivity');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { orgAdminIds } = require('../utils/access');
const { findInScope } = require('../utils/scoped');

// Organisation-level lead tracker. Routes are mounted behind requireOrgAdmin, so only admins of
// :orgId reach these handlers, and every query is filtered by that organisation.

const populateLead = (query) =>
  query
    .populate('owner', 'name email')
    .populate('createdBy', 'name email')
    .populate('updatedBy', 'name email');

// Field changes worth recording in the lead's history.
const TRACKED = {
  status: 'Status',
  owner: 'Owner',
  priority: 'Priority',
  value: 'Estimated value',
  nextFollowUp: 'Next follow-up',
  expectedCloseDate: 'Expected close',
};

const normalise = (v) => {
  if (v === undefined || v === null || v === '') return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object' && v._id) return String(v._id);
  return typeof v === 'object' ? String(v) : v;
};

async function assertOwner(organisationId, owner) {
  if (!owner) return;
  const admins = await orgAdminIds(organisationId);
  if (!admins.includes(String(owner))) throw new ApiError(400, 'The lead owner must be an admin of this organisation');
}

function scopeFor(req) {
  req.scope = { filter: { organisation: req.organisation._id } };
}

const listLeads = asyncHandler(async (req, res) => {
  const filter = { organisation: req.organisation._id };
  const { status, owner, priority, q } = req.query;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (owner === 'none') filter.owner = null;
  else if (owner) filter.owner = owner;
  if (q) {
    const rx = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100), 'i');
    filter.$or = [{ name: rx }, { companyName: rx }, { contactPerson: rx }, { email: rx }, { interestedService: rx }];
  }
  const leads = await populateLead(Lead.find(filter)).sort({ order: 1, createdAt: -1 });
  res.json({ leads });
});

const getLead = asyncHandler(async (req, res) => {
  scopeFor(req);
  const lead = await findInScope(Lead, req, 'leadId', 'lead');
  const [populated, activity] = await Promise.all([
    populateLead(Lead.findById(lead._id)),
    LeadActivity.find({ lead: lead._id }).populate('user', 'name email').sort({ createdAt: -1 }).limit(200),
  ]);
  res.json({ lead: populated, activity });
});

const createLead = asyncHandler(async (req, res) => {
  const data = req.body;
  await assertOwner(req.organisation._id, data.owner);
  const status = data.status || 'New';
  if (data.order === undefined) {
    const last = await Lead.findOne({ organisation: req.organisation._id, status }).sort({ order: -1 });
    data.order = last ? last.order + 1 : 0;
  }
  const lead = await Lead.create({
    ...data,
    status,
    organisation: req.organisation._id,
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });
  await LeadActivity.create({
    lead: lead._id,
    organisation: req.organisation._id,
    type: 'created',
    message: `Lead created in ${status}`,
    to: status,
    user: req.user._id,
  });
  res.status(201).json({ lead: await populateLead(Lead.findById(lead._id)) });
});

const updateLead = asyncHandler(async (req, res) => {
  scopeFor(req);
  const lead = await findInScope(Lead, req, 'leadId', 'lead');
  const data = req.body;
  if (data.owner !== undefined) await assertOwner(req.organisation._id, data.owner);

  const changes = [];
  for (const [field, label] of Object.entries(TRACKED)) {
    if (data[field] === undefined) continue;
    const from = normalise(lead[field]);
    const to = normalise(data[field]);
    if (from !== to) changes.push({ field, label, from, to });
  }

  Object.assign(lead, data, { updatedBy: req.user._id });
  await lead.save();

  if (changes.length) {
    await LeadActivity.insertMany(
      changes.map((c) => ({
        lead: lead._id,
        organisation: req.organisation._id,
        type: c.field === 'status' ? 'status' : 'update',
        field: c.field,
        from: c.from,
        to: c.to,
        message: c.field === 'status' ? `Moved from ${c.from} to ${c.to}` : `${c.label} changed`,
        user: req.user._id,
      }))
    );
  }
  res.json({ lead: await populateLead(Lead.findById(lead._id)) });
});

const deleteLead = asyncHandler(async (req, res) => {
  scopeFor(req);
  const lead = await findInScope(Lead, req, 'leadId', 'lead');
  await Promise.all([lead.deleteOne(), LeadActivity.deleteMany({ lead: lead._id })]);
  res.json({ message: 'Lead deleted', id: lead._id });
});

/** Free-text note / follow-up record on the lead's timeline. */
const addLeadNote = asyncHandler(async (req, res) => {
  scopeFor(req);
  const lead = await findInScope(Lead, req, 'leadId', 'lead');
  const activity = await LeadActivity.create({
    lead: lead._id,
    organisation: req.organisation._id,
    type: 'note',
    message: req.body.message,
    user: req.user._id,
  });
  await Lead.updateOne({ _id: lead._id }, { $set: { updatedBy: req.user._id, updatedAt: new Date() } });
  res.status(201).json({ activity: await LeadActivity.findById(activity._id).populate('user', 'name email') });
});

module.exports = { listLeads, getLead, createLead, updateLead, deleteLead, addLeadNote };
