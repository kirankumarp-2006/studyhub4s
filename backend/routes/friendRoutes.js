import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getFriends,
  getFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend
} from '../controllers/friendController.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', getFriends);
router.get('/requests', getFriendRequests);
router.post('/requests', sendFriendRequest);
router.post('/requests/:id/accept', acceptFriendRequest);
router.post('/requests/:id/reject', rejectFriendRequest);
router.delete('/requests/:id', cancelFriendRequest);
router.delete('/:friendUserId', removeFriend);

export default router;
