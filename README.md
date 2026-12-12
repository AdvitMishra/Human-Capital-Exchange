# Human Capital Exchange

> **Find who already has the skill.**  
> Internal talent discovery platform built for the **Human Capital Exchange** track to surface hidden employee capabilities from project evidence before defaulting to external hires.

---

## Repository Structure

This project is designed to live within the hackathon repository structure without altering the shared root tracks or starter folders:

```text
.
├── README.md                      This file
├── problem-statements/            One detailed statement per track
├── sample-data/                   Synthetic starter data for each track
│   ├── dealflow/
│   ├── human-capital-exchange/
│   └── price-pulse/
├── SUBMISSION_TEMPLATE.md         Copy into your team folder
├── JUDGING.md                     How projects are scored
└── teams/                         Your work goes here
```

> When submitting to the hackathon repository, place the application source inside `teams/<your-team-name>/` and keep `problem-statements/`, `sample-data/`, `SUBMISSION_TEMPLATE.md`, and `JUDGING.md` unchanged.

---

## What It Does

- **Project Match Studio**: Paste a project brief or load a sample brief to extract required skills and proficiency levels (`1–5`), rank all 60 fictional Nimbus Retail employees deterministically, and surface **Hidden Talent** whose job titles do not reflect their hands-on project skills.
- **Human-in-the-Loop Approvals**: Project Leads review exact verbatim evidence quotes, project sources, recency, and availability before clicking **Approve** or **Decline** on any candidate.
- **Workforce Skill Gap Plan**: Live breakdown of **Filled internally**, **Awaiting approval**, and **External hires**, with **Train / Move / Hire** recommendations, estimated onboarding/ramp times, and hidden talent rate calculated from real matches and approvals.
- **Employees Directory & Self-Corrections**: Searchable 3-column talent directory where anyone can inspect public skill evidence, and an Employee can update availability or submit a self-correction on **their own linked profile only** (`Correction awaiting review`).
- **Instant Demo Account & Full Firebase Mode**:
  - **Try Demo Account**: Runs immediately in a sandboxed browser session (`localStorage`) with all 60 fictional employees preloaded and Lead/Employee role switching in the header.
  - **Google Sign-In + Cloud Firestore**: Persists projects, extracted skills, approvals, and employee self-corrections behind verified Google accounts and strict `firestore.rules`.

---

## Privacy & Ethical Safeguards

- **Fictional synthetic data only**: Uses 60 fictional Nimbus Retail employee profiles.
- **Zero protected attributes**: No age, gender, religion, caste, disability, or proxy fields exist in schemas, prompts, or UI.
- **Zero private-message surveillance**: Evidence comes strictly from project logs and self-reported updates.
- **Human approval required**: AI assists with skill extraction and alias normalization; humans make every staffing decision.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4
- **Backend**: Express (`server.ts`) serving API routes and Vite middleware on port `3000`
- **AI**: Server-side `@google/genai` (`gemini-4-hydrogen`) for project & employee skill extraction
- **Auth & Database**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`firestore.rules`)

---

## Local Setup & Environment Variables

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables** (copy the template; never commit `.env` files):
   ```bash
   cp .env.example .env
   ```
   Fill in your server-side key in `.env`:
   - `GEMINI_API_KEY` — kept strictly on the server (never prefixed with `VITE_`).
   - `APP_URL` — hosting URL (for example `http://localhost:3000`).

3. **Configure Firebase (optional if using Demo Account only)**:
   - Copy `firebase-applet-config.example.json` to `firebase-applet-config.json` and fill in your Firebase project settings, **or** set `FIREBASE_API_KEY` and `VITE_FIREBASE_*` variables in `.env`.
   - Deploy `firestore.rules` to your Firebase project before testing authenticated reads/writes.

4. **Run the app**:
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.

5. **Typecheck & production build**:
   ```bash
   npm run lint
   npm run build
   ```

---

## Secrets & Git Hygiene

`.gitignore` excludes all local secret and credential files from version control, including:
- `.env` and `.env.*` (while keeping `.env.example` tracked)
- `firebase-applet-config.json` (while keeping `firebase-applet-config.example.json` tracked)
- `*.key`, `*.pem`, `*.p12`, `*.pfx`, `*.jks`, `*serviceAccount*.json`, `*credentials*.json`, `*secret*.json`, and `api-keys.*`
