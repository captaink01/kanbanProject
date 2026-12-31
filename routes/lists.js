const express = require('express');
const router = express.Router({ mergeParams: true }); // to access projectId from parent route
const authenticate = require('../middleware/authenticate');
const listController = require('../controllers/listController');

router.use(authenticate);
router.use(require('../middleware/input').ids);

router.post('/', listController.createList);
router.get('/', listController.getLists);
router.put('/:listId', listController.updateList);
router.delete('/:listId', listController.deleteList);

router.param('listId', require('../middleware/input').ids);
router.patch('/:listId/move', listController.moveList);
module.exports = router;
