import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import {
  chatWithGemini,
  summarizeDocument,
  generateInsights,
  listConversations,
  createConversation,
  renameConversation,
  deleteConversation,
  getConversationMessages,
  clearConversationMessages,
  getAiStatus
} from '../controllers/aiController.js';

const router = express.Router();
const aiLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 20 });

router.use(requireAuth);
router.get('/status', getAiStatus);

// Conversation management
router.get('/conversations', listConversations);
router.post('/conversations', createConversation);
router.patch('/conversations/:id', renameConversation);
router.delete('/conversations/:id', deleteConversation);
router.get('/conversations/:id/messages', getConversationMessages);
router.delete('/conversations/:id/messages', clearConversationMessages);

// Rate-limited AI inference endpoints
router.post('/chat', aiLimiter, chatWithGemini);
router.post('/summarize', aiLimiter, summarizeDocument);
router.post('/insights', aiLimiter, generateInsights);

export default router;
