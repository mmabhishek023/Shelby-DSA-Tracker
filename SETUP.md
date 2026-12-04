# DSA Quest Tracker — Setup Guide

Personal single-user setup with **Supabase (no auth, RLS disabled)**, **LeetCode auto-fetch**, and **Gemini / ChatGPT AI Sheet Import**.

---

## 1. Local Development

```bash
npm install
cp .env.example .env
# Add your Supabase Project URL and Anon Key in .env
npm run dev
```

---

## 2. Database Setup (`supabase/schema.sql`)

1. Open your Supabase Dashboard (`jhjqeymstlajttrbizox`) → **SQL Editor** → **New Query**.
2. Paste the contents of `supabase/schema.sql` and click **Run** (creates `settings`, `topics`, `patterns`, `sub_patterns`, `questions`, and `sunday_contests` with RLS disabled).

---

## 3. Link Project & Set AI Secrets

```bash
npx supabase login
npx supabase link --project-ref jhjqeymstlajttrbizox
npx supabase secrets set GEMINI_API_KEY=your_gemini_api_key
npx supabase secrets set OPENAI_API_KEY=your_openai_api_key
```

---

## 4. Deploy Edge Functions (`--no-verify-jwt`)

Because this is a single-user app without Supabase Auth, deploy both Edge Functions with `--no-verify-jwt`:

```bash
npx supabase functions deploy fetch-leetcode-problem --no-verify-jwt
npx supabase functions deploy analyze-dsa-sheet --no-verify-jwt
```

---

## 5. Production Build

```bash
npm run build
```
