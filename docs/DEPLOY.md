# Deploying HerShield (free options)

## Option 1: Render free (recommended for a permanent URL)

The app is one Docker service (React build + FastAPI, which serves the site).

1. Push this repo to GitHub (public is fine; no secrets are committed).
2. Go to https://render.com → **New → Web Service** → connect this repo.
   Render reads `render.yaml`, or set manually:
   - Runtime: **Docker**, Dockerfile path: `./Dockerfile`
   - Plan: **Free**
3. Set the environment variables in Render (never commit them):
   - `LLM_API_KEY` (SEA-LION key; optional — chat falls back to templates)
   - `ADMIN_USERNAME` (e.g. `police`) and `ADMIN_PASSWORD` (strong)
4. Deploy. First build takes several minutes (npm build + pip). URL:
   `https://hershield.onrender.com` style.

Honest limits on the free tier:
- **512 MB RAM** → the local voice models are not installed here. Voice
  endpoints report unavailable; the mic/Hear button show the polite message.
  Text chat, forms, Support Desk, Know Your Rights all work.
- **Ephemeral disk**: the SQLite file is rebuilt (re-seeded) on every restart,
  so submitted cases/accounts do not survive a redeploy or idle spin-down.
  For the demo that is fine; for real use add a paid persistent disk or move
  to Postgres.
- Free services **sleep** after inactivity; the first visit takes ~30–60 s.

If you have trial credits ($50 promo etc.): you do NOT need them for the
free plan. With credits, the best upgrade is a **Persistent Disk**:
Render dashboard → your service → Disks → Add Disk (1 GB, mount path
`/var/data`) → add env `HERSHIELD_DATA_DIR=/var/data` → redeploy.
Then the SQLite database and helper letters survive restarts and the
Support Desk keeps every case.

## Option 2: Cloudflare Quick Tunnel from your laptop (full features)

Best for the pitch: everything works, including voice, with zero cost.

```powershell
# terminal 1
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000

# terminal 2
cloudflared tunnel --no-autoupdate --protocol http2 --url http://127.0.0.1:8000
```

Share the printed `https://….trycloudflare.com` link. The laptop must stay on,
and the link changes on every restart. `--protocol http2` is needed on
networks that block QUIC (like ours).

## Option 3: Oracle Cloud Always Free VM (full app + voice, permanent)

A free-forever VM (ARM/AMD) runs Python + the voice models comfortably.
Requires an Oracle account with card verification and manual setup
(Ubuntu, python3, nginx/caddy optional; run uvicorn as a service, use the
VM's public IP or a free subdomain). Best "real deployment" story; more
setup time than Render.

## What NOT to rely on
- Hugging Face Docker/Gradio Spaces: now require a paid PRO plan.
- Vercel/Netlify/Cloudflare Pages alone: static frontend hosts only; this
  app needs a Python process for the API.
- Railway/Fly/Koyeb: trial credits or card requirements, not reliably free.
