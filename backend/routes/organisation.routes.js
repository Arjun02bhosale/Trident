const { Router } = require('express');
const validate = require('../middleware/validate');
const { verifyToken, requireOrgMember, requireOrgAdmin, requireOrgScope } = require('../middleware/auth');
const schemas = require('../utils/schemas');
const organisations = require('../controllers/organisation.controller');
const leads = require('../controllers/lead.controller');
const invitations = require('../controllers/invitation.controller');
const scopedModules = require('./scoped.routes');

const router = Router();

router.use(verifyToken);

// Only organisations the caller belongs to; anything else is a 404.
router.get('/', organisations.listOrganisations);
router.get('/:orgId', requireOrgMember, organisations.getOrganisation);
router.get('/:orgId/members', requireOrgAdmin, organisations.listMembers);

// ---- Lead tracker (organisation admins) ----
router.get('/:orgId/leads', requireOrgAdmin, leads.listLeads);
router.post('/:orgId/leads', requireOrgAdmin, validate({ body: schemas.leadCreate }), leads.createLead);
router.get('/:orgId/leads/:leadId', requireOrgAdmin, leads.getLead);
router.patch('/:orgId/leads/:leadId', requireOrgAdmin, validate({ body: schemas.leadUpdate }), leads.updateLead);
router.delete('/:orgId/leads/:leadId', requireOrgAdmin, leads.deleteLead);
router.post('/:orgId/leads/:leadId/notes', requireOrgAdmin, validate({ body: schemas.leadNote }), leads.addLeadNote);

// ---- Invitations (organisation admins) ----
router.get('/:orgId/invitations', requireOrgAdmin, invitations.listInvitations);
router.post('/:orgId/invitations', requireOrgAdmin, validate({ body: schemas.invitationCreate }), invitations.createInvitation);
router.post('/:orgId/invitations/:invitationId/resend', requireOrgAdmin, invitations.resendInvitation);
router.delete('/:orgId/invitations/:invitationId', requireOrgAdmin, invitations.revokeInvitation);

// ---- Organisation workspace: notes, calendar, meetings, todo (organisation admins) ----
router.use('/:orgId', scopedModules(requireOrgScope));

module.exports = router;
