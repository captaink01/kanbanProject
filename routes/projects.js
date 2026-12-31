const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const projectController = require('../controllers/projectController');

router.use(authenticate); // protect all routes
router.use(require('../middleware/input').ids);

router.post('/', projectController.createProject);
router.get('/', projectController.getProjects);
router.get('/:id', projectController.getProject);
router.put('/:id', projectController.updateProject);
router.delete('/:id', projectController.deleteProject);

router.param('id', require('../middleware/input').ids);
router.get('/:id/board', projectController.getBoard);
module.exports = router;
