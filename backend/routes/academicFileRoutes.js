import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadAcademic } from '../middleware/uploadMiddleware.js';
import {
  uploadAcademicFile,
  getMyAcademicFiles,
  getSharedWithMeFiles,
  getSignedFileAccess,
  updateFileSharing,
  revokeFileShare,
  toggleFavoriteFile,
  deleteAcademicFile
} from '../controllers/academicFileController.js';

const router = express.Router();

router.use(requireAuth);
router.post('/', uploadAcademic.single('file'), uploadAcademicFile);
router.get('/mine', getMyAcademicFiles);
router.get('/shared-with-me', getSharedWithMeFiles);
router.get('/:id/access', getSignedFileAccess);
router.put('/:id/sharing', updateFileSharing);
router.delete('/:id/shares/:targetUserId', revokeFileShare);
router.patch('/:id/favorite', toggleFavoriteFile);
router.delete('/:id', deleteAcademicFile);

export default router;
