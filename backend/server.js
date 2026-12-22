import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import imageRoutes from './routes/imageRoutes.js';
import authRoutes from './routes/authRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import friendRoutes from './routes/friendRoutes.js';
import academicFileRoutes from './routes/academicFileRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import studyRoutes from './routes/studyRoutes.js';
import innovationRoutes from './routes/innovationRoutes.js';
import aiDocRoutes from './routes/aiDocRoutes.js';
import { isSupabaseConfigured } from './config/supabase.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security headers (no extra dependency needed)
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// API Routes (protected with Supabase JWT auth middleware inside each router)
app.use('/api/auth', authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/academic-files', academicFileRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/study', studyRoutes);
app.use('/api/innovation', innovationRoutes);
app.use('/api/ai-docs', aiDocRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/images', imageRoutes);

// Health check endpoint (public, reveals no secrets)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'StudyHub AI API',
    geminiAi: process.env.GEMINI_API_KEY ? 'Active' : 'Fallback Engine Ready',
    supabase: isSupabaseConfigured ? 'Configured' : 'Not Configured',
    time: new Date().toISOString()
  });
});

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Global Error Handler (handles Multer size/type errors cleanly too)
app.use((err, req, res, next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: 'File exceeds the maximum allowed upload size.'
    });
  }
  console.error('Unhandled Server Error:', err?.message || err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

app.listen(PORT, () => {
  console.log(`🚀 StudyHub AI API running on http://localhost:${PORT}`);
});
