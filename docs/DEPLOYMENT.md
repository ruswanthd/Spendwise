# Deploying SpendWise Live for Free

This guide deploys the complete working stack (**React + FastAPI + PostgreSQL**) at **₹0 / $0 cost** using generous free tiers:

| Layer | Free Service | Notes |
| :--- | :--- | :--- |
| Code Hosting | **GitHub** | Stores your repo safely (`.env` is gitignored!) |
| Database (PostgreSQL) | **Neon** (`neon.tech`) | Permanently free PostgreSQL tier |
| Backend (FastAPI) | **Render** (`render.com`) | Free Docker Web Service (sleeps after 15 min idle, wakes in ~30–50s) |
| Frontend (React + Vite) | **Netlify** (`netlify.com`) or **Vercel** | Permanently free HTTPS CDN + same-origin `/api` proxy |

---

## Step 1: Push Your Code to GitHub
1. Go to https://github.com/new and create a **new repository** (e.g., `spendwise`).
   - Do **not** initialize with README/gitignore (we already have them!).
2. Run in PowerShell inside `e:\project\Expense tracker`:
   ```powershell
   git remote add origin https://github.com/YOUR_USERNAME/spendwise.git
   git branch -M main
   git push -u origin main
   ```
   *(Verify `.env` is NOT on GitHub — it is blocked by `.gitignore`.)*

---

## Step 2: Create a Free PostgreSQL Database (Neon)
1. Sign up free at https://neon.tech (no credit card required).
2. Create a project named **`spendwise`**.
3. Copy the **Connection String** (looks like `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`).
   - SpendWise automatically converts `postgresql://` to `postgresql+psycopg://` for you!

---

## Step 3: Deploy the FastAPI Backend (Render)
1. Sign up free at https://render.com and connect your GitHub account.
2. Click **New + → Blueprint** (or **Web Service**) and select your `spendwise` repo.
   - If using **Web Service** manually:
     - **Root Directory:** `backend`
     - **Runtime:** `Docker`
     - **Instance Type:** `Free`
     - **Health Check Path:** `/api/health`
3. Add these **Environment Variables**:
   - `DATABASE_URL` = *(your Neon connection string from Step 2)*
   - `SECRET_KEY` = *(click Generate, or run `python -c "import secrets; print(secrets.token_urlsafe(48))"`) *
   - `ENVIRONMENT` = `production`
   - `COOKIE_SECURE` = `true`
   - `COOKIE_SAMESITE` = `lax`
   - `CORS_ORIGINS` = `https://YOUR-SITE.netlify.app` *(update after Step 4)*
4. Deploy! Render builds the Docker container, automatically runs `alembic upgrade head` (creating all tables + 16 default categories on Neon), and starts FastAPI.
5. Copy your live backend URL (e.g., `https://spendwise-api.onrender.com`) and verify:
   `https://spendwise-api.onrender.com/api/health` returns `"database": "connected"`.

---

## Step 4: Deploy the React Frontend (Netlify)
1. Open [frontend/netlify.toml](../frontend/netlify.toml), uncomment the `/api/*` proxy block, and replace `YOUR-RENDER-BACKEND` with your actual Render URL:
   ```toml
   [[redirects]]
     from = "/api/*"
     to = "https://spendwise-api.onrender.com/api/:splat"
     status = 200
     force = true
   ```
   > **Why proxy `/api/*`?** Because SpendWise uses secure **HttpOnly cookies** + CSRF tokens. Proxying `/api/*` through Netlify keeps cookies **same-origin**, so login works reliably on Chrome, Safari, Firefox, and mobile phones!
2. Commit and push that change to GitHub:
   ```powershell
   git add frontend/netlify.toml
   git commit -m "Configure Netlify API proxy to live backend"
   git push
   ```
3. In **Netlify** (`app.netlify.com`): **Add new site → Import an existing project → GitHub → `spendwise`**.
   - **Base directory:** `frontend`
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Click **Deploy site**, copy your live `https://xxxx.netlify.app` URL, and add it to `CORS_ORIGINS` on Render!

---

## Troubleshooting
- **First login after idle takes ~40 seconds:** Normal for Render Free tier cold starts.
- **CORS / 403 CSRF error:** Make sure `/api/*` proxy is enabled in `frontend/netlify.toml` and `CORS_ORIGINS` on Render includes your exact `https://...` Netlify URL (no trailing slash).
- **Local vs Cloud Data:** Your local PostgreSQL data stays safely on your laptop. To bring existing transactions online, export them via **Reports → Export CSV** locally, then import them on your live site via **Import Statements**!
