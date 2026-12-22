import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Real Supabase Auth verification endpoint (replaces simulated demo login/register)
router.get('/me', requireAuth, (req, res) => {
  res.json({
    success: true,
    data: {
      id: req.user.id,
      email: req.user.email,
      user_metadata: req.user.user_metadata || {},
      created_at: req.user.created_at
    }
  });
});

export default router;
