const ChecklistItem = require('../models/ChecklistItem');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const ChecklistTemplate = require('../models/ChecklistTemplate');
const { audit } = require('../utils/audit');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { touchProject } = require('../utils/members');
const { findInScope } = require('../utils/scoped');

const populateItem = (query) => query.populate('completedBy', 'name email');

/** Template items as [{ title, section }], whether it is sectioned or a plain list. */
function templateChecklist(template) {
  if (template.sections?.length) {
    return template.sections.flatMap((s) => s.items.map((title) => ({ title, section: s.name })));
  }
  return (template.items || []).map((title) => ({ title, section: '' }));
}

/**
 * Templates for the Create Project dialog: the built-in ones, plus — with ?organisation=<id> — that
 * organisation's own templates (only for its admins, who are the only ones who can create projects).
 */
const listTemplates = asyncHandler(async (req, res) => {
  const orgId = req.query.organisation;
  const or = [{ organisation: null }];
  if (orgId && mongoose.isValidObjectId(orgId) && req.orgRole(orgId) === 'admin') or.push({ organisation: orgId });
  const templates = await ChecklistTemplate.find({ active: true, $or: or }).sort({ organisation: -1, order: 1, name: 1 });
  res.json({ templates });
});

// ---------- Organisation templates: /organisations/:orgId/templates (requireOrgAdmin) ----------

const populateTemplate = (query) => query.populate('createdBy', 'name email').populate('updatedBy', 'name email');

async function findOrgTemplate(req) {
  const { templateId } = req.params;
  if (!mongoose.isValidObjectId(templateId)) throw new ApiError(400, 'Invalid template id');
  const template = await ChecklistTemplate.findOne({ _id: templateId, organisation: req.organisation._id, active: true });
  if (!template) throw new ApiError(404, 'Template not found');
  return template;
}

const flatten = (sections) => sections.flatMap((s) => s.items);

const listOrgTemplates = asyncHandler(async (req, res) => {
  const templates = await populateTemplate(
    ChecklistTemplate.find({ organisation: req.organisation._id, active: true })
  ).sort({ updatedAt: -1 });
  res.json({ templates });
});

const createOrgTemplate = asyncHandler(async (req, res) => {
  const { name, description, sections } = req.body;
  const orgId = req.organisation._id;
  if (await ChecklistTemplate.exists({ organisation: orgId, active: true, name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') })) {
    throw new ApiError(409, `A template called “${name}” already exists`);
  }
  const template = await ChecklistTemplate.create({
    key: `org-${orgId}-${crypto.randomBytes(5).toString('hex')}`,
    name,
    description,
    sections,
    items: flatten(sections),
    organisation: orgId,
    createdBy: req.user._id,
    updatedBy: req.user._id,
    order: 100,
  });
  await audit(req, 'template.create', { organisation: orgId, targetType: 'ChecklistTemplate', targetId: template._id, meta: { name } });
  res.status(201).json({ template: await populateTemplate(ChecklistTemplate.findById(template._id)) });
});

const updateOrgTemplate = asyncHandler(async (req, res) => {
  const template = await findOrgTemplate(req);
  const { name, description, sections } = req.body;
  if (name !== undefined) template.name = name;
  if (description !== undefined) template.description = description;
  if (sections !== undefined) {
    template.sections = sections;
    template.items = flatten(sections);
  }
  template.updatedBy = req.user._id;
  await template.save();
  await audit(req, 'template.update', { organisation: req.organisation._id, targetType: 'ChecklistTemplate', targetId: template._id });
  res.json({ template: await populateTemplate(ChecklistTemplate.findById(template._id)) });
});

/** Soft delete: projects already created from it keep their checklists. */
const deleteOrgTemplate = asyncHandler(async (req, res) => {
  const template = await findOrgTemplate(req);
  template.active = false;
  template.updatedBy = req.user._id;
  await template.save();
  await audit(req, 'template.delete', { organisation: req.organisation._id, targetType: 'ChecklistTemplate', targetId: template._id });
  res.json({ message: 'Template deleted', id: template._id });
});

const listItems = asyncHandler(async (req, res) => {
  const items = await populateItem(ChecklistItem.find({ project: req.project._id })).sort({ order: 1, createdAt: 1 });
  res.json({ items });
});

// Adding, renaming, reordering and deleting items: project admins. Ticking items off: any member.
const createItem = asyncHandler(async (req, res) => {
  const last = await ChecklistItem.findOne({ project: req.project._id }).sort({ order: -1 });
  const item = await ChecklistItem.create({
    project: req.project._id,
    title: req.body.title,
    section: req.body.section || '',
    order: last ? last.order + 1 : 0,
    createdBy: req.user._id,
  });
  await touchProject(req.project._id);
  res.status(201).json({ item: await populateItem(ChecklistItem.findById(item._id)) });
});

const updateItem = asyncHandler(async (req, res) => {
  req.scope = { filter: { project: req.project._id } };
  const item = await findInScope(ChecklistItem, req, 'itemId', 'checklist item');
  const { title, order, done, section } = req.body;

  if ((title !== undefined || order !== undefined || section !== undefined) && req.projectRole !== 'admin') {
    throw new ApiError(403, 'Only project admins can edit checklist items');
  }
  if (title !== undefined) item.title = title;
  if (section !== undefined) item.section = section;
  if (order !== undefined) item.order = order;
  if (done !== undefined && done !== item.done) {
    item.done = done;
    item.completedBy = done ? req.user._id : null;
    item.completedAt = done ? new Date() : null;
  }
  await item.save();
  await touchProject(req.project._id);
  res.json({ item: await populateItem(ChecklistItem.findById(item._id)) });
});

const deleteItem = asyncHandler(async (req, res) => {
  req.scope = { filter: { project: req.project._id } };
  const item = await findInScope(ChecklistItem, req, 'itemId', 'checklist item');
  await item.deleteOne();
  await touchProject(req.project._id);
  res.json({ message: 'Checklist item deleted', id: item._id });
});

module.exports = {
  listTemplates,
  listItems,
  createItem,
  updateItem,
  deleteItem,
  listOrgTemplates,
  createOrgTemplate,
  updateOrgTemplate,
  deleteOrgTemplate,
  templateChecklist,
};
