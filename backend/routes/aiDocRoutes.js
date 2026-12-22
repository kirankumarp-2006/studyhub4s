import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import {
  getAccessibleDocFiles,
  getDocQaHistory,
  analyzeDocument
} from '../controllers/aiDocController.js';

const router = express.Router();
const docAiLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 15 });

router.use(requireAuth);
router.get('/files', getAccessibleDocFiles);
router.get('/:fileId/history', getDocQaHistory);
router.post('/:fileId/analyze', docAiLimiter, analyzeDocument);

export default router;
