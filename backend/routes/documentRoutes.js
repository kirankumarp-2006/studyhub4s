import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { getDocuments, uploadDocument } from '../controllers/documentController.js';
import { uploadAcademic } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.use(requireAuth);
router.get('/', getDocuments);
router.post('/upload', uploadAcademic.single('file'), uploadDocument);

export default router;
