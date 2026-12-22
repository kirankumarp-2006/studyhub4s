import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadAvatar } from '../middleware/uploadMiddleware.js';
import {
  getMyProfile,
  updateMyProfile,
  discoverStudents,
  getStudentProfileById,
  uploadMyAvatar,
  removeMyAvatar
} from '../controllers/profileController.js';

const router = express.Router();

router.use(requireAuth);
router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.post('/me/avatar', uploadAvatar.single('avatar'), uploadMyAvatar);
router.delete('/me/avatar', removeMyAvatar);
router.get('/discover', discoverStudents);
router.get('/:id', getStudentProfileById);

export default router;
