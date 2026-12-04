# DSA Quest Tracker

A sleek, dark-mode Data Structures & Algorithms tracker built with **Vite + React + TypeScript + Tailwind CSS + Supabase** (PostgreSQL with Row Level Security, Auth, and Deno Edge Functions).

## Features
- **Pattern-First Hierarchy**: Organize problems by `Topic → Pattern → Sub-Pattern` with live counts, topic progress bars, inline creation, rename, and delete.
- **Add by LeetCode #**: Auto-fetches problem title, slug, difficulty, and URL via the `fetch-leetcode-problem` Edge Function (with manual fallback modal).
- **Spaced Repetition**: Quick reschedule buttons (`+1d`, `+2d`, `+7d`, `Mastered`) and a **Today's Revisions** queue with a pulsing due-count badge.
- **AI Sheet Importer**: Upload `.csv`, `.xlsx`, or `.txt` files (or paste LeetCode URLs) and structure them with **Gemini 2.5 Flash** or **ChatGPT (gpt-4o-mini)** before merging into your tree.
- **Sunday Contest Mode**: 60-minute blind contest simulator with `3–5` random non-mastered problems, hidden patterns with reveal toggle, and contest history saved to `sunday_contests`.
- **Demo Mode (LocalStorage)**: Works immediately out of the box without Supabase keys.

---

## Quick Start (Local)

```bash
npm install
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or use Demo Mode)
npm run dev
```

---

## Supabase Setup

### 1. Run the Database Schema
Open your Supabase project **Dashboard → SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run** (or execute via Supabase CLI):

```bash
supabase db push --file supabase/schema.sql
```

### 2. Set Edge Function Secrets
Configure your AI provider keys in Supabase secrets:

```bash
supabase secrets set GEMINI_API_KEY=your_gemini_api_key
supabase secrets set OPENAI_API_KEY=your_openai_api_key
```

### 3. Deploy Both Edge Functions

```bash
supabase functions deploy fetch-leetcode-problem
supabase functions deploy analyze-dsa-sheet
```

### 4. Production Build

```bash
npm run build
```
