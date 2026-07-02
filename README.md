# 🏙️ CitizenCare AI

Smart AI-driven municipal complaint routing system built with React, Express, TypeScript, persistent JSON storage, and optional Gemini 2.5 Flash classification.

## Features

- Citizen complaint filing with title, description, GPS/location, optional contact, and photo evidence
- Public ticket IDs and complaint tracking ledger
- AI triage with Gemini when `GEMINI_API_KEY` is configured, plus deterministic fallback routing when it is not
- Category, severity, department routing, priority scoring, duplicate guard, and spam-risk flagging
- Officer control room with filters, live status updates, hotspot map, analytics, CSV export, seeded demo data, and natural-language CityInsight answers
- Voice dictation support in browsers that expose Web Speech APIs

## Quick start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

The API runs on `http://localhost:8787` and stores complaints in `data/complaints.json`. Uploaded images are saved under `public/uploads/`.

## Optional Gemini setup

Create `.env.local` or export the key before starting the API:

```bash
export GEMINI_API_KEY=your_key_here
npm run dev
```

Without a key, CitizenCare AI still works using safe local rules for routing, severity scoring, duplicate detection, and analytics.

## Useful commands

```bash
npm run build        # type-check and build the frontend
npm run typecheck    # TypeScript validation
npm run test:smoke   # validates fallback complaint routing
npm run preview      # production-style Express + built frontend
```

## Project layout

```text
server/              Express API, AI routing, JSON persistence
src/                 React citizen portal + admin dashboard
public/uploads/      uploaded complaint evidence
data/complaints.json local persistent complaint database
```
