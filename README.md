# Nyxion Labs — Demand Forecasting
## Full Stack: FastAPI + Clerk + Supabase + Next.js

---

## Architecture

```
Vercel (Next.js frontend)
  └── Clerk (auth — issues JWTs)
  └── calls → Railway (FastAPI backend)
                └── verifies Clerk JWT
                └── reads/writes → Supabase (Postgres)
```

---

## Step 1 — Get the Kaggle Dataset

1. Create a free Kaggle account at kaggle.com
2. Go to: https://www.kaggle.com/competitions/store-sales-time-series-forecasting/data
3. Accept the rules and download the dataset
4. Unzip into `backend/data/`:
   ```
   backend/data/train.csv
   backend/data/stores.csv
   ```

---

## Step 2 — Set Up Supabase

1. Go to https://supabase.com → New project
2. Once created, go to **SQL Editor → New query**
3. Paste the entire contents of `backend/schema.sql` and click Run
4. Go to **Settings → API** and copy:
   - `Project URL` → SUPABASE_URL
   - `service_role` key → SUPABASE_SERVICE_KEY  ← (backend only, never expose)
   - `anon` key → NEXT_PUBLIC_SUPABASE_ANON_KEY  ← (frontend safe)

---

## Step 3 — Set Up Clerk

1. Go to https://clerk.com → Create application
2. Enable Email/Password + Google sign-in
3. Go to **API Keys** and copy:
   - Publishable key → NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
   - Secret key → CLERK_SECRET_KEY
4. Go to **JWT Templates → Clerk** → copy the PEM public key
   → CLERK_PEM_PUBLIC_KEY  (or use JWKS URL below)

   **Easier alternative — use JWKS URL:**
   - In Clerk Dashboard → API Keys → scroll down to "JWT public key"
   - Copy the JWKS URL (looks like: https://yourapp.clerk.accounts.dev/.well-known/jwks.json)
   - Set that as CLERK_JWKS_URL in backend .env instead of the PEM

---

## Step 4 — Seed Supabase with Kaggle Data

```bash
cd backend

# Create virtualenv
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# Install deps
pip install -r requirements.txt

# Copy and fill env
cp .env.example .env
# → Fill SUPABASE_URL and SUPABASE_SERVICE_KEY

# Run seed (loads ~1 year for 5 stores — takes ~2 min)
python seed_supabase.py
```

You should see:
```
Seeding stores... → 54 stores seeded
Seeding product families... → 33 families seeded
Seeding sales history... → Inserting 57,xxx rows...
✅ Supabase seeding complete!
```

---

## Step 5 — Run the Backend Locally

```bash
cd backend
source venv/bin/activate

# Fill remaining env vars (Clerk key)
# Then:
uvicorn main:app --reload --port 8000
```

Test it:
```bash
curl http://localhost:8000/health
# → {"status":"ok","service":"nyxion-forecasting-api"}
```

Interactive docs: http://localhost:8000/docs

---

## Step 6 — Deploy Backend to Railway

1. Go to https://railway.app → New project → Deploy from GitHub repo
2. Point it to your repo, set the root directory to `backend/`
3. Railway auto-detects the Procfile: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add environment variables in Railway dashboard:
   ```
   SUPABASE_URL=...
   SUPABASE_SERVICE_KEY=...
   CLERK_PEM_PUBLIC_KEY=...   (or CLERK_JWKS_URL=...)
   ENVIRONMENT=production
   ```
5. Deploy → copy the public URL (e.g. https://nyxion-api.railway.app)

---

## Step 7 — Run the Frontend Locally

```bash
cd frontend
npm install

cp .env.local.example .env.local
# Fill all values:
# NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
# CLERK_SECRET_KEY=sk_test_...
# NEXT_PUBLIC_SUPABASE_URL=...
# NEXT_PUBLIC_SUPABASE_ANON_KEY=...
# NEXT_PUBLIC_API_URL=http://localhost:8000  ← local backend

npm run dev
# → http://localhost:3000
```

---

## Step 8 — Deploy Frontend to Vercel

1. Push your repo to GitHub
2. Go to https://vercel.com → New project → import repo
3. Set root directory to `frontend/`
4. Add all env vars from `.env.local.example` (use Railway URL for NEXT_PUBLIC_API_URL)
5. Deploy

Add your Vercel URL to Clerk:
- Clerk Dashboard → Domains → Add your vercel.app URL

Tighten CORS in `backend/main.py`:
```python
allow_origins=["https://your-app.vercel.app"]
```

---

## Project Structure

```
nyxion-forecasting/
├── backend/
│   ├── main.py          ← FastAPI app (all routes)
│   ├── auth.py          ← Clerk JWT verification
│   ├── database.py      ← Supabase client singleton
│   ├── forecaster.py    ← XGBoost + SARIMA ensemble model
│   ├── seed_supabase.py ← Load Kaggle data into Supabase
│   ├── schema.sql       ← Run this in Supabase SQL editor first
│   ├── requirements.txt
│   ├── Procfile         ← Railway deployment
│   └── .env.example
│
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── layout.tsx           ← ClerkProvider wrapper
    │   │   ├── page.tsx             ← Redirects to /dashboard or /sign-in
    │   │   ├── globals.css          ← Design tokens + fonts
    │   │   ├── dashboard/page.tsx   ← Main dashboard
    │   │   ├── sign-in/[[...]]/page.tsx
    │   │   └── sign-up/[[...]]/page.tsx
    │   ├── components/
    │   │   ├── ForecastChart.tsx    ← Recharts area chart + CI band
    │   │   ├── ForecastForm.tsx     ← Store/family/horizon selector
    │   │   ├── MetricCard.tsx       ← KPI cards
    │   │   └── RunHistory.tsx       ← Table of past runs
    │   └── lib/
    │       └── api.ts               ← Typed API client with Clerk token injection
    ├── middleware.ts    ← Clerk route protection
    ├── next.config.js
    ├── tailwind.config.js
    └── .env.local.example
```

---

## For Your Nyxion Labs Website Case Study

Once deployed, add these **real numbers** from your dashboard to replace the fake metrics:

- **MAE / MAPE** — read from the dashboard after running forecasts on Corporación Favorita data
- **Models deployed** — however many runs you've done
- **Dataset** — "3 years of transactional history, 54 stores, 33 product families"
- **Tech stack** — XGBoost + SARIMA ensemble, FastAPI, deployed on Railway

Take screenshots of the live dashboard for the case study card on your site.

---

## Troubleshooting

| Issue | Fix |
|---|---|
| 401 on API calls | Check CLERK_PEM_PUBLIC_KEY has proper newlines (replace `\n` with actual newlines) |
| 404 on forecast | Run `seed_supabase.py` first — store/family must exist in sales_history |
| Supabase RLS error | Backend uses service role key which bypasses RLS — check .env |
| Railway crash | Check `$PORT` env var is being used — Procfile handles this automatically |
| Slow first forecast | SARIMA fit takes 10–20s on first run — normal behaviour |
