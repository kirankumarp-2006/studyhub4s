# StudyHub AI — Futuristic Student Productivity, Collaboration & AI Platform

A full-stack educational SaaS platform combining **AI-powered tutoring & PDF RAG**, **Friends & Connections**, **RLS-protected secure academic file sharing**, **StudyVerse gamification**, **Virtual Study Rooms**, **Skill Roadmaps**, **Smart Exam Prep**, **Campus Resource Hub**, and interactive **3D WebGL visuals**.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router 7, Three.js / React Three Fiber / Drei, Framer Motion, Lucide Icons
- **Backend:** Node.js, Express 4, `@supabase/supabase-js`, `@google/generative-ai`, `multer`, `pdf-parse`
- **Database & Storage:** Supabase (PostgreSQL + Row Level Security + private `academic-files` & public `avatars` Storage buckets)
- **AI Engine:** Google Gemini (`gemini-3.5-flash-lite` primary, automatic fallback to `gemini-3.6-flash` / `gemini-3.7-flash`)

---

## Quick Start (Local Development)

### 1. Apply Database Migrations in Supabase (Required Once)
Open your **Supabase Dashboard → SQL Editor → New query**, paste and run:
- `backend/models/migrations/RUN_ALL_MIGRATIONS.sql` *(idempotent single script combining migrations `001` + `002` + `003` + schema cache reload)*

Confirm under **Storage**:
- `academic-files` → **Public = OFF** (private, 25 MB limit)
- `avatars` → **Public = ON** (profile pictures only, 5 MB limit)

### 2. Configure Environment Variables

**`backend/.env`** (copy from `backend/.env.example`):
```env
PORT=5000
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

**`frontend/.env`**:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Run Both Servers
```bash
# Terminal 1 — Backend
cd backend
npm install
npm run dev

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

---

## Production Deployment

### Backend → Render
1. Push this repo to GitHub.
2. In **Render Dashboard → New → Blueprint**, select this repo (`render.yaml` is already configured with `rootDir: backend`).
3. Fill in the secret environment variables:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
   - `CORS_ORIGINS` = your Vercel frontend URL (e.g. `https://studyhub-ai.vercel.app`)
4. Deploy and copy your live backend URL (e.g. `https://studyhub-ai-backend.onrender.com`).

### Frontend → Vercel
1. In **Vercel Dashboard → Add New Project**, import this GitHub repo.
2. Set **Root Directory** to `frontend` (`frontend/vercel.json` handles SPA routing automatically).
3. Add Environment Variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_API_BASE_URL` = `https://your-backend.onrender.com/api`
4. Click **Deploy**.

### Supabase Auth Redirect URLs (For Google OAuth)
In **Supabase Dashboard → Authentication → URL Configuration**:
- Set **Site URL** to your live Vercel URL (`https://your-app.vercel.app`).
- Add `https://your-app.vercel.app/dashboard` to **Redirect URLs**.
