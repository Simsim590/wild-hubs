# Wild Hubs — Setup Guide

## Step 1: Set up your Supabase database

Go to your Supabase project → **SQL Editor** and run this SQL to create the tables:

```sql
-- Sites table
create table sites (
  id text primary key,
  name text not null,
  type text,
  country text,
  region text,
  link text,
  status text default 'Watchlist',
  notes text,
  scores jsonb default '{}',
  photos jsonb default '[]',
  overall_score text,
  added_by_id text,
  added_by_name text,
  updated_by text,
  edits jsonb default '[]',
  created_at bigint,
  updated_at bigint
);

-- Settings table (for shared criteria)
create table settings (
  key text primary key,
  value jsonb
);

-- Allow all authenticated users to read/write (shared data)
alter table sites enable row level security;
alter table settings enable row level security;

create policy "Authenticated users can do everything with sites"
  on sites for all
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated users can do everything with settings"
  on settings for all
  to authenticated
  using (true)
  with check (true);
```

## Step 2: Deploy to Vercel

1. Download this folder as a zip (or push to GitHub)
2. Go to **vercel.com** → sign up free
3. Click **Add New Project**
4. Either:
   - **Drag and drop** the project folder, OR
   - Connect your GitHub and push this folder first
5. Vercel will auto-detect it as a Vite/React project
6. Click **Deploy** — done in about 60 seconds

You'll get a URL like `wild-hubs-xyz.vercel.app`

## Step 3: Add to phone home screen

**iPhone (Safari):**
1. Open your Vercel URL in Safari
2. Tap the Share button (box with arrow)
3. Tap "Add to Home Screen"
4. Tap Add — it appears as an app icon

**Android (Chrome):**
1. Open your Vercel URL in Chrome
2. Tap the three dots menu
3. Tap "Add to Home screen"

## Step 4: Share with your husband

Just send him the Vercel URL and tell him to register with his own email. All data is shared automatically.

---

## Custom domain (optional)

In Vercel → your project → Settings → Domains, you can add a custom domain like `wildhubs.com` (~£10/year from Namecheap or Google Domains).
