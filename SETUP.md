# Memora — Complete Setup Guide

## 1. Supabase Project Setup

### Create a Project
1. Go to [supabase.com](https://supabase.com) → **New project**
2. Choose a name (e.g., `memora`), set a secure database password, select your closest region
3. Wait ~2 minutes for the project to initialize

### Run the Database Migration
1. In your Supabase dashboard → **SQL Editor** → **New query**
2. Open the file: `supabase/migrations/001_initial_schema.sql`
3. Paste the entire contents into the SQL editor and click **Run**
4. You should see: `Success. No rows returned.`

### Get Your Credentials
1. Go to **Settings → API**
2. Copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon (public) key** → `VITE_SUPABASE_ANON_KEY`

---

## 2. Google OAuth Configuration

### Step 1 — Google Cloud Console
1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (or use an existing one)
3. Enable the **Google+ API** (or **Google Identity** API)
4. Navigate to **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
5. Application type: **Web application**
6. Name: `Memora`
7. Add authorized redirect URIs:
   - **For local development**: `https://[YOUR-PROJECT-REF].supabase.co/auth/v1/callback`
   - **For production (Vercel)**: `https://[YOUR-PROJECT-REF].supabase.co/auth/v1/callback`
8. Copy the **Client ID** and **Client Secret**

### Step 2 — Enable Google Auth in Supabase
1. In Supabase → **Authentication → Providers → Google**
2. Toggle **Enable Google provider**
3. Paste your **Client ID** and **Client Secret**
4. Under **Redirect URL**, copy the displayed URL (looks like `https://xxx.supabase.co/auth/v1/callback`) — this is what you added in Google Console
5. Save

---

## 3. Local Development

```bash
# 1. Clone / navigate to the project
cd /path/to/memora

# 2. Install dependencies
npm install

# 3. Create environment file
cp .env.example .env.local

# 4. Fill in your Supabase credentials
nano .env.local
# Add:
# VITE_SUPABASE_URL=https://your-project-ref.supabase.co
# VITE_SUPABASE_ANON_KEY=your-anon-key-here

# 5. Start development server
npm run dev
# → Opens at http://localhost:5173
```

---

## 4. Vercel Deployment

### Option A — Vercel CLI
```bash
npm i -g vercel
vercel login
vercel --prod
```

### Option B — GitHub + Vercel Dashboard
1. Push your code to a GitHub repository
2. Go to [vercel.com](https://vercel.com) → **New Project** → Import your repo
3. Framework preset: **Vite**
4. Add environment variables:
   | Name | Value |
   |------|-------|
   | `VITE_SUPABASE_URL` | `https://xxx.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | your anon key |
5. Deploy

### Post-deploy: Add your Vercel domain to Supabase Auth
1. In Supabase → **Authentication → URL Configuration**
2. Add your Vercel URL to **Redirect URLs**: `https://your-app.vercel.app`
3. Set **Site URL** to: `https://your-app.vercel.app`

---

## 5. Environment Variables Reference

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_SUPABASE_URL` | Your Supabase project URL | ✅ |
| `VITE_SUPABASE_ANON_KEY` | Supabase anonymous public key (safe for frontend) | ✅ |

> **Security note**: Never use the `service_role` key in frontend code. The `anon` key is designed for client-side use and is protected by Row Level Security.

---

## 6. Running Tests

```bash
npm run test
```

The scheduler unit tests in `src/engine/scheduler.test.ts` verify the spaced repetition logic independently of the UI.

---

## 7. Project Structure

```
memora/
├── src/
│   ├── components/
│   │   ├── ui.tsx              # Base UI components (Button, Card, Modal, etc.)
│   │   ├── AppLayout.tsx       # Sidebar layout
│   │   ├── AuthGuard.tsx       # Route protection
│   │   └── ToastProvider.tsx   # Toast notifications
│   ├── engine/
│   │   ├── scheduler.ts        # Spaced repetition logic (pure functions)
│   │   └── scheduler.test.ts   # Unit tests
│   ├── hooks/
│   │   ├── useAuth.tsx         # Authentication context
│   │   ├── useCategories.ts    # Category CRUD
│   │   ├── useLearningUnits.ts # Learning unit CRUD + filtering
│   │   ├── useDashboard.ts     # Dashboard stats
│   │   ├── useAnalytics.ts     # Analytics data
│   │   └── useTheme.ts         # Dark mode toggle
│   ├── lib/
│   │   └── supabase.ts         # Supabase client
│   ├── pages/
│   │   ├── AuthPage.tsx        # Google sign-in
│   │   ├── Dashboard.tsx       # Main dashboard
│   │   ├── Library.tsx         # Learning unit library
│   │   ├── LearningUnitForm.tsx # Add/edit form
│   │   ├── LearningUnitView.tsx # Detail view
│   │   ├── RevisionSession.tsx  # Study session (most important)
│   │   ├── Analytics.tsx       # Charts and stats
│   │   └── Settings.tsx        # Categories and preferences
│   ├── types/
│   │   └── index.ts            # TypeScript types
│   ├── App.tsx                 # Router
│   └── main.tsx                # Entry point
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql  # Database schema
├── public/
│   └── favicon.svg
├── .env.example                # Environment template
├── vercel.json                 # Vercel SPA routing config
├── tailwind.config.js
├── vite.config.ts
└── package.json
```

---

## 8. Known Limitations & Future Work

- **FSRS algorithm**: The scheduler is modular and designed to be replaced. The current SM-2-inspired algorithm can be swapped by replacing `src/engine/scheduler.ts`.
- **Offline support**: Not implemented per the original specification.
- **Custom intervals**: Interval configuration is display-only; editing intervals will require a future Settings update.
- **Full-text search**: Currently uses `ilike` on title/description. For better full-text search over notes content, enable Supabase's `pg_trgm` extension.
- **Image uploads in notes**: Markdown supports image URLs; local image upload would require Supabase Storage.
- **Multiple users**: RLS policies are in place but the Google OAuth is open — if you want to restrict access to only your account, you can add an additional RLS condition using your user ID.
