const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { analyzeProject } = require('../controllers/aiController');

// POST /api/ai/projects/:id/analyze
router.post('/projects/:id/analyze', auth, analyzeProject);

module.exports = router;
