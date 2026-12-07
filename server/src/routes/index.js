const router = require('express').Router();
const { sendSuccess } = require('../utils/response');

router.get('/health', (_req, res) => sendSuccess(res, { status: 'ok', time: new Date() }));

router.use('/auth', require('./auth.routes'));
router.use('/public', require('./public.routes'));
// Everything else requires authentication (enforced inside domain.routes)
router.use('/', require('./domain.routes'));

module.exports = router;
