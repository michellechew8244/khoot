# Solid Xpress Academy 🚀
### Learn. Play. Improve. Grow.

Internal gamified training academy for **Solid Xpress M Sdn Bhd** — courses, SOP training,
department learning, self-paced quizzes, **live quiz competitions**, points, badges,
leaderboards, rewards, certificates, reports and an AI question generator.

---

## ▶ How to run (zero setup)

**Just double-click `index.html`.** It runs entirely in your browser — no install,
no server, no internet needed. Works on desktop, tablet and mobile browsers.

> Data is stored in your browser (localStorage). Each browser/device has its own copy.
> Use **Settings → Factory reset** to restore the sample data at any time.

### Demo logins
| Role | Email | Password |
|------|-------|----------|
| Super Admin | `admin@solidxpress.com` | `admin123` |
| Trainer / Management | `trainer@solidxpress.com` | `trainer123` |
| Department Manager | `csmanager@solidxpress.com` | `manager123` |
| Staff / Learner | `weijie@solidxpress.com` | `staff123` |

(Or use the **Quick demo login** buttons on the sign-in screen.)

---

## ✨ What's included

- **4 roles** — Super Admin, Trainer, Department Manager, Staff — each with tailored dashboards & access control.
- **12 departments** and **10 training categories** (Company Foundation, Logistics, Customs, Permits, Sales, Finance, Warehouse, HR…).
- **5 seeded courses** with lessons, key points, quizzes and certificates.
- **Question bank** — MCQ, true/false, short answer; 4 difficulty levels; add/edit questions.
- **Self-paced quiz engine** — one question at a time, instant feedback, explanations, retries, scoring.
- **Live quiz game** — game PIN, QR, lobby, countdown, per-question timer, speed-based scoring
  (base 1000 + speed bonus + streak bonus), live leaderboard and winner podium. Playable solo
  against simulated teammates on one device.
- **Gamification** — points ledger, 12 badges (auto-awarded), individual & department leaderboards.
- **Rewards** — redeem points; management approval / issue workflow.
- **Certificates** — printable / save-as-PDF completion certificates with unique IDs.
- **Reports** — 14 CSV exports (progress, department performance, quiz results, completion, certificates, rewards, leaderboard, weak topics, plus 6 material reports below).
- **AI Assistant** — generate quiz questions from pasted SOP/text (prototype), plus scenario/case-study helpers.
- **Training Material Upload Module** — upload PDF/PPT/Word/Excel/images/videos or paste a YouTube/Vimeo/Loom/Google
  Drive link; attach to a course; assign to all staff, a department, specific users, or an onboarding/monthly group
  with due dates, required quiz, reminders, certificate and reward points; in-app PDF/image/video preview with
  80%-watched video completion tracking; Material Library with filters/search; per-material completion & comments;
  **AI "Generate Quiz from Material"** with a trainer approval step; 6 dedicated CSV reports; management dashboard
  widgets (most/least viewed, overdue, department completion ranking, AI-approval queue).
- **Notifications**, **audit log**, and a **JSON data backup/export**.

---

## 🗂 Project structure

```
index.html          App shell (loads everything, no build step)
assets/styles.css   Design system & brand
js/seed.js          Sample data (departments, courses, questions, users, badges, rewards)
js/store.js         Data layer — mirrors the 29-table schema, backed by localStorage
js/ui.js            Shared UI (toast, modal, CSV, charts, badge engine, scoring)
js/filestore.js     IndexedDB blob storage for uploaded training material files
js/pages.js         All page renderers (dashboards, courses, quiz, rewards, reports, admin…)
js/live.js          Live quiz game engine (host + participant)
js/materials.js     Training Material Upload Module (upload/library/preview/assign/AI-quiz)
js/app.js           Auth, role-based navigation, router, bootstrap
```

The 25 tables from the spec (`users`, `courses`, `quizzes`, `live_games`, `points`,
`badges`, `certificates`, `audit_logs`, …) plus 4 added for the material module
(`material_assignments`, `material_progress`, `material_comments`,
`ai_generated_material_questions`) exist as arrays inside `store.js`.

### Training Material Upload Module — notes & simplifications
- File blobs are stored in the browser's **IndexedDB** (`js/filestore.js`), not localStorage,
  so larger files (e.g. videos up to 500MB) don't hit the ~5–10MB localStorage limit. There is
  still a hard ceiling based on the device's available storage/quota.
- PDF preview uses the browser's native PDF viewer (`<embed>`); images and uploaded videos
  play natively. **PPT/Word/Excel have no in-browser preview** — staff download the file
  instead (matches the spec's fallback behavior).
- External video links support YouTube, Vimeo, Loom and Google Drive via URL pattern
  matching; other hosts fall back to an "open in new tab" button.
- "New staff onboarding group" = staff created in the last 30 days (falls back to all staff
  if none qualify); "Monthly training group" = all active staff — there's no separate cohort
  concept in this prototype.
- Due-date reminders and low-completion-rate alerts are computed **when a page renders**
  (no background job), so they show up the next time someone opens the app/dashboard rather
  than at the exact due time.

---

## 🔧 From prototype → production

The data layer (`js/store.js`) is deliberately isolated so it can be swapped for a real
backend without touching the UI:

1. **Database** — recreate the 25 tables in **Supabase/PostgreSQL** (shapes already match).
2. **Auth** — replace the demo hash with Supabase Auth (email + password); passwords are
   never stored in plaintext server-side.
3. **File upload** — wire SOP/PDF/video uploads to Supabase Storage.
4. **Live game realtime** — replace the single-device simulation in `js/live.js` with
   Supabase Realtime / WebSockets so host and players sync across devices.
5. **AI** — connect `SXA.pages.ai`'s generator to the **Claude API** (`claude-opus-4-8`)
   for real SOP-to-quiz generation, explanations, role-plays and weak-area analysis.
6. **Reports** — the CSV exporters can add server-side Excel generation.

Prepared for future phases: WhatsApp/email reminders, HR/payroll & KPI integration,
multilingual (EN / BM / 中文), and a native mobile app.
