const Organisation = require('../models/Organisation');
const asyncHandler = require('../utils/asyncHandler');

const listOrganisations = asyncHandler(async (_req, res) => {
  const organisations = await Organisation.find().sort({ order: 1, name: 1 });
  res.json({ organisations });
});

module.exports = { listOrganisations };
