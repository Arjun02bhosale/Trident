const { Router } = require('express');
const { verifyToken } = require('../middleware/auth');
const { listOrganisations } = require('../controllers/organisation.controller');

const router = Router();

router.get('/', verifyToken, listOrganisations);

module.exports = router;
